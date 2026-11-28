from dataclasses import dataclass

from allauth.socialaccount.models import SocialAccount
from django.contrib.auth import get_user_model
from django.db.models import Count, Prefetch, Q

from ...shared.logger import logger
from ...shared.media_urls import normalize_media_url
from ...shared.public_cache import best_effort_get, best_effort_set
from ...shared.text import normalize_bio, normalize_primary_color
from ..models import UserBadge, UserStats
from .avatar_service import get_user_avatar_url
from .cache import get_user_profile_cache_key
from .profile_expression import expression_payload, normalize_expression_payload

User = get_user_model()


@dataclass(slots=True)
class ProfileResult:
    data: dict
    cache_hit: bool


def _social_accounts_prefetch() -> Prefetch:
    return Prefetch(
        "socialaccount_set",
        queryset=SocialAccount.objects.filter(provider="google").only(
            "user_id", "provider", "extra_data"
        ),
        to_attr="_prefetched_social_accounts",
    )


def _featured_badges_prefetch() -> Prefetch:
    return Prefetch(
        "badges",
        queryset=UserBadge.objects.filter(badge__is_active=True, is_featured=True)
        .select_related("badge")
        .order_by("-granted_at")[:3],
        to_attr="_prefetched_badges",
    )


def build_profile_user_queryset(*, include_badges: bool = True):
    queryset = User.objects.select_related("userprofile", "stats").prefetch_related(
        _social_accounts_prefetch()
    )
    if include_badges:
        queryset = queryset.prefetch_related(_featured_badges_prefetch()).annotate(
            _total_badges_count=Count(
                "badges",
                filter=Q(badges__badge__is_active=True),
                distinct=True,
            )
        )
    return queryset


def get_current_user_profile(user_id: int) -> ProfileResult:
    # One payload and one cache entry: the old ``?full=true`` variant built the
    # same data under a second key (A22). The query parameter is still accepted.
    cache_key = get_user_profile_cache_key(user_id)
    cached_data = best_effort_get(cache_key, source="own profile")
    if cached_data:
        normalized = _normalize_profile_payload(cached_data)
        if normalized != cached_data:
            best_effort_set(cache_key, normalized, 300, source="own profile")
        return ProfileResult(data=with_live_list_stats(normalized), cache_hit=True)

    user = build_profile_user_queryset().get(pk=user_id)
    stats_data = _get_stats_snapshot(user)
    data = _build_profile_data(user, stats_data)

    badges, total_badges_count = get_featured_badges(user)
    data["badges"] = badges
    data["total_badges_count"] = total_badges_count

    best_effort_set(cache_key, data, 300, source="own profile")
    return ProfileResult(data=with_live_list_stats(data), cache_hit=False)


def with_live_list_stats(data):
    """Replace the materialised list numbers with the live summary's (P1).

    ``UserStats`` is refreshed asynchronously, so right after a list write it
    disagreed with the Stats tab. Every view now reads the list summary, which
    is dropped on each write; follower/favourite/review counts are unchanged.
    """
    if not isinstance(data, dict) or not data.get("id"):
        return data
    from .list_service import live_list_stats

    return {**data, **live_list_stats(data["id"])}


def get_featured_badges(user):
    featured_badges = getattr(user, "_prefetched_badges", None)
    if featured_badges is None:
        featured_badges = list(
            UserBadge.objects.filter(user=user, badge__is_active=True, is_featured=True)
            .select_related("badge")
            .order_by("-granted_at")[:4]
        )
    badges = [
        {
            "id": ub.badge.id,
            "name": ub.badge.name,
            "slug": ub.badge.slug,
            "icon": ub.badge.icon,
            "image": normalize_media_url(ub.badge.image.url) if ub.badge.image else None,
            "color": ub.badge.color,
            "description": ub.badge.description,
        }
        for ub in featured_badges[:3]
    ]
    total_count = getattr(user, "_total_badges_count", None)
    if total_count is None:
        total_count = len(featured_badges)
        if total_count > 3:
            total_count = UserBadge.objects.filter(user=user, badge__is_active=True).count()
    return badges, total_count


def _get_stats_snapshot(user):
    try:
        stats = user.stats
        return {
            "followers_count": stats.followers_count,
            "following_count": stats.following_count,
            "anime_count": stats.anime_count,
            "episodes_watched": stats.episodes_watched,
            "total_minutes": getattr(stats, "total_minutes", 0),
            "days_watched": round(stats.days_watched, 1),
            "mean_score": round(stats.mean_score, 1) if stats.mean_score else None,
            "favorites_count": stats.favorites_count,
            "reviews_count": stats.reviews_count,
            "resonance_count": stats.resonance_count,
        }
    except UserStats.DoesNotExist:
        from .stats_service import calculate_user_stats

        # Computed live, follow counts included (they used to be zeroed here,
        # so a user with no ``UserStats`` row saw 0 followers on their own profile).
        stats_data = calculate_user_stats(user)

        from ..tasks import request_user_stats_refresh

        request_user_stats_refresh(user.id)
        return stats_data


def _build_profile_data(user, stats_data):
    profile = getattr(user, "userprofile", None)
    data = {
        "id": user.id,
        "username": user.username,
        "email": user.email,
        "date_joined": user.date_joined,
        "avatar": get_user_avatar_url(user),
        "banner": normalize_media_url(profile.banner.url) if profile and profile.banner else None,
        "bio": normalize_bio(profile.bio if profile else None),
        "is_private": profile.is_private if profile else False,
        "show_adult_content": profile.show_adult_content if profile else False,
        "email_verified": profile.email_verified if profile else False,
        "social_links": profile.social_links if profile else [],
        "profile_primary_color": normalize_primary_color(
            profile.profile_primary_color if profile else None
        ),
        "preferred_timezone": profile.preferred_timezone
        if profile and profile.preferred_timezone
        else "auto",
        "points": profile.points if profile else 0,
        "has_password": user.has_usable_password(),
        "pending_email": (profile.pending_email or None) if profile else None,
        "is_staff": user.is_staff,
        "is_superuser": user.is_superuser,
        **expression_payload(profile),
    }

    if stats_data:
        data.update(stats_data)

    logger.debug("Built current user profile payload", extra={"user_id": user.id})
    return data


def _normalize_profile_payload(data):
    if not isinstance(data, dict):
        return data
    normalized = dict(data)
    normalized["bio"] = normalize_bio(normalized.get("bio"))
    normalized["profile_primary_color"] = normalize_primary_color(
        normalized.get("profile_primary_color")
    )
    normalized["show_adult_content"] = bool(normalized.get("show_adult_content", False))
    normalize_expression_payload(normalized)
    normalized["preferred_timezone"] = _normalize_preferred_timezone(
        normalized.get("preferred_timezone")
    )
    return normalized


def _normalize_preferred_timezone(value):
    if isinstance(value, str):
        candidate = value.strip()
        if candidate:
            return candidate
    return "auto"
