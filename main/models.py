# ==============================================================================
# File: main/models.py
# Description: SQLite relational database schema for profiles, clothing items,
#              saved outfits, and weekly outfit plans.
# ==============================================================================

from django.db import models
from django.contrib.auth.models import User

# ==============================================================================
# Model: UserProfile
# Purpose: Stores user display name, cropped avatar, onboarding state, & tag schema
# ==============================================================================
class UserProfile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='profile')
    display_name = models.CharField(max_length=50, blank=True)
    profile_pic = models.ImageField(upload_to='profile_pics/', blank=True, null=True)
    wardrobe_goal = models.CharField(max_length=100, blank=True)
    custom_tag_schema = models.JSONField(default=dict, blank=True)
    has_completed_onboarding = models.BooleanField(default=False)

    def __str__(self):
        return f"{self.user.username}'s Profile"

# ==============================================================================
# Model: ClothingItem
# Purpose: Stores PNG cutout image, category type, preset tags, and custom tags
# ==============================================================================
class ClothingItem(models.Model):
    TYPE_CHOICES = [
        ('Top', 'Top'),
        ('Bottom', 'Bottom'),
        ('Shoes', 'Shoes'),
        ('Accessories', 'Accessories'),
    ]

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='clothing_items')
    image = models.ImageField(upload_to='clothing_items/')
    item_type = models.CharField(max_length=30, choices=TYPE_CHOICES, default='Top')
    color = models.CharField(max_length=40, blank=True)
    texture = models.CharField(max_length=40, blank=True)
    silhouette = models.CharField(max_length=40, blank=True)
    occasion = models.CharField(max_length=40, blank=True)
    custom_tags = models.JSONField(default=dict, blank=True)
    is_favorite = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.item_type} #{self.id} ({self.user.username})"

# ==============================================================================
# Model: Outfit
# Purpose: Stores saved outfit combinations, 2D canvas coordinates, and favorites
# ==============================================================================
class Outfit(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='outfits')
    name = models.CharField(max_length=100, default='Untitled Outfit')
    items = models.ManyToManyField(ClothingItem, related_name='outfits')
    canvas_layout = models.JSONField(default=list, blank=True)
    tags = models.JSONField(default=dict, blank=True)
    is_favorite = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.user.username} - {self.name}"

# ==============================================================================
# Model: WeeklyPlan
# Purpose: Maps a day of a given week (Mon=0..Sun=6) to a saved Outfit
# ==============================================================================
class WeeklyPlan(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='weekly_plans')
    week_start = models.DateField()
    day_index = models.IntegerField()  # 0=Mon ... 6=Sun
    outfit = models.ForeignKey(Outfit, on_delete=models.CASCADE, related_name='planned_days')

    class Meta:
        unique_together = ('user', 'week_start', 'day_index')
