# ==============================================================================
# File: main/urls.py
# Description: Maps HTML page routes, JSON REST APIs, and root PWA /sw.js.
# ==============================================================================

from django.urls import path
from . import views
from django.views.generic import TemplateView

urlpatterns = [

    # ==========================================================================
    # Authentication & Landing Routes
    # ==========================================================================
    path('', views.home, name='home'),
    path('login/', views.login_view, name='login'),
    path('register/', views.register_view, name='register'),
    path('logout/', views.logout_view, name='logout'),

    # ==========================================================================
    # 3-Step User Onboarding & AI Background Removal
    # ==========================================================================
    path('onboarding/profile/', views.onboarding_step1_view, name='onboarding_step1'),
    path('onboarding/first-item/', views.onboarding_step2_view, name='onboarding_step2'),
    path('onboarding/tag-item/<int:item_id>/', views.onboarding_step3_view, name='onboarding_step3'),
    path('api/remove-bg/', views.remove_bg_api, name='remove_bg_api'),

    # ==========================================================================
    # Main Closet, Tagging & Global Tag Management APIs
    # =====================================================================
    path('closet/', views.closet_view, name='closet'),
    path('closet/add/', views.add_item_view, name='add_item'),
    path('closet/tag/<int:item_id>/', views.tag_item_view, name='tag_item'),
    path('closet/item/<int:item_id>/edit/', views.edit_item_tags_view, name='edit_item_tags'),
    path('closet/item/<int:item_id>/favorite/', views.toggle_favorite_api, name='toggle_favorite'),
    path('closet/item/<int:item_id>/delete/', views.delete_item_api, name='delete_item'),
    path('api/tags/manage/', views.manage_custom_tags_api, name='manage_custom_tags'),

    # ==========================================================================
    # Outfit Manager (Builder, Weekly Calendar & Saved Outfits)
    # ==========================================================================
    path('outfits/', views.outfit_manager_view, name='outfit_manager'),
    path('api/outfits/save/', views.save_outfit_api, name='save_outfit'),
    path('api/outfits/<int:outfit_id>/favorite/', views.toggle_outfit_favorite_api, name='toggle_outfit_favorite'),
    path('api/outfits/<int:outfit_id>/delete/', views.delete_outfit_api, name='delete_outfit'),
    path('api/outfits/plan/', views.save_weekly_plan_api, name='save_weekly_plan'),

    # ==========================================================================
    # Profile, Scrap Book & PWA Service Worker
    # ==========================================================================
    path('scrapbook/', views.scrapbook_view, name='scrapbook'),
    path('profile/', views.profile_view, name='profile'),
    path('sw.js', TemplateView.as_view(template_name='sw.js', content_type='application/javascript'), name='sw_js'),
]
