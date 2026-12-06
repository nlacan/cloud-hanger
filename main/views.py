# ==============================================================================
# File: main/views.py
# Description: Handles authentication, 3-step onboarding, AI background removal
#              (rembg + Pillow), closet CRUD, Outfit Manager APIs, and Profile.
# ==============================================================================

import base64
import io
import json
from PIL import Image
from rembg import remove, new_session

from django.core.files.base import ContentFile
from django.http import JsonResponse
from django.shortcuts import render, redirect, get_object_or_404
from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.models import User
from django.contrib import messages
from django.core.validators import validate_email
from django.core.exceptions import ValidationError
from .models import UserProfile, ClothingItem, Outfit, WeeklyPlan
from datetime import date, timedelta

REMBG_SESSION = new_session("u2netp")

PRESET_TAGS = {
    'types': ['Top', 'Bottom', 'Shoes', 'Accessories'],
    'colors': ['Black', 'White', 'Grey', 'Beige / Cream', 'Brown', 'Red', 'Pink', 'Orange', 'Yellow', 'Green', 'Blue', 'Purple', 'Multi / Pattern'],
    'textures': ['Cotton', 'Denim', 'Knit / Wool', 'Leather', 'Silk / Satin', 'Linen', 'Fleece', 'Sheer / Mesh', 'Metallic'],
    'silhouettes': ['Fitted', 'Oversized', 'Cropped', 'Relaxed / Loose', 'A-Line', 'High-Waisted', 'Wide-Leg', 'Structured'],
    'occasions': ['Casual / Everyday', 'Work / Office', 'Formal / Dressy', 'Party / Night Out', 'Gym / Active', 'Loungewear'],
}

# ==============================================================================
# Authentication Views (home, login_view, register_view, logout_view)
# Purpose: Manages landing routing, account registration, login, and logout
# ==============================================================================
def home(request):
    if request.user.is_authenticated:
        profile, _ = UserProfile.objects.get_or_create(user=request.user)
        if not profile.has_completed_onboarding:
            return redirect('onboarding_step1')
        return redirect('closet')
    return render(request, 'main/home.html')


def login_view(request):
    if request.user.is_authenticated:
        return redirect('closet')

    if request.method == 'POST':
        identifier = request.POST.get('identifier', '').strip()
        password = request.POST.get('password', '')

        if not identifier or not password.strip():
            messages.error(request, 'Please enter both your email/username and password.')
            return render(request, 'main/login.html')

        username = identifier
        if '@' in identifier:
            user_obj = User.objects.filter(email__iexact=identifier).first()
            if user_obj:
                username = user_obj.username

        user = authenticate(request, username=username, password=password)
        if user is not None:
            login(request, user)
            profile, _ = UserProfile.objects.get_or_create(user=user)
            if not profile.has_completed_onboarding:
                return redirect('onboarding_step1')
            return redirect('closet')
        else:
            messages.error(request, 'Invalid email/username or password.')

    return render(request, 'main/login.html')


def register_view(request):
    if request.user.is_authenticated:
        return redirect('closet')

    if request.method == 'POST':
        username = request.POST.get('username', '').strip()
        email = request.POST.get('email', '').strip()
        password = request.POST.get('password', '')
        confirm_password = request.POST.get('confirm_password', '')

        if not all([username, email, password.strip(), confirm_password.strip()]):
            messages.error(request, 'All fields are required!')
            return render(request, 'main/register.html')

        if ' ' in username:
            messages.error(request, 'Username cannot contain spaces.')
            return render(request, 'main/register.html')

        try:
            validate_email(email)
        except ValidationError:
            messages.error(request, 'Please enter a valid email address (with an @).')
            return render(request, 'main/register.html')

        if len(password) < 8:
            messages.error(request, 'Password must be at least 8 characters long.')
            return render(request, 'main/register.html')

        if password != confirm_password:
            messages.error(request, 'Passwords do not match.')
            return render(request, 'main/register.html')

        if User.objects.filter(username__iexact=username).exists():
            messages.error(request, 'That username is already taken.')
            return render(request, 'main/register.html')

        if User.objects.filter(email__iexact=email).exists():
            messages.error(request, 'An account with that email already exists.')
            return render(request, 'main/register.html')

        user = User.objects.create_user(username=username, email=email, password=password)
        UserProfile.objects.create(user=user, display_name=username)
        login(request, user)
        return redirect('onboarding_step1')

    return render(request, 'main/register.html')

def logout_view(request):
    logout(request)
    return redirect('home')

# ==============================================================================
# Onboarding Views (onboarding_step1_view, step2_view, step3_view)
# Purpose: Guides new users through avatar cropping, item upload, and tagging
# ==============================================================================
def onboarding_step1_view(request):
    if not request.user.is_authenticated:
        return redirect('home')

    profile, _ = UserProfile.objects.get_or_create(user=request.user)

    if request.method == 'POST':
        display_name = request.POST.get('display_name', '').strip()
        cropped_data = request.POST.get('cropped_avatar', '').strip()

        if not display_name:
            messages.error(request, 'Please enter a display name!')
            return render(request, 'main/onboarding_step1.html', {'profile': profile})

        profile.display_name = display_name

        if cropped_data and cropped_data.startswith('data:image/'):
            fmt, imgstr = cropped_data.split(';base64,')
            ext = fmt.split('/')[-1]
            file_name = f"user_{request.user.id}_avatar.{ext}"
            profile.profile_pic.save(file_name, ContentFile(base64.b64decode(imgstr)), save=False)

        profile.save()
        return redirect('onboarding_step2')

    return render(request, 'main/onboarding_step1.html', {'profile': profile})

def onboarding_step2_view(request):
    if not request.user.is_authenticated:
        return redirect('home')

    if request.method == 'POST':
        processed_data = request.POST.get('processed_image_data', '').strip()

        if not processed_data or not processed_data.startswith('data:image/png;base64,'):
            messages.error(request, 'Please take or select a photo first!')
            return render(request, 'main/onboarding_step2.html')

        _, imgstr = processed_data.split(';base64,')
        item = ClothingItem(user=request.user)
        item.image.save(
            f"user_{request.user.id}_first_item.png",
            ContentFile(base64.b64decode(imgstr)),
            save=True,
        )
        return redirect('onboarding_step3', item_id=item.id)

    return render(request, 'main/onboarding_step2.html')

def onboarding_step3_view(request, item_id):
    if not request.user.is_authenticated:
        return redirect('home')

    item = ClothingItem.objects.filter(id=item_id, user=request.user).first()
    if not item:
        return redirect('onboarding_step2')

    profile, _ = UserProfile.objects.get_or_create(user=request.user)

    if request.method == 'POST':
        return _save_item_tags(
            request, item, profile,
            redirect_to='closet',
            mark_onboarded=True,
            template_name='main/onboarding_step3.html'
        )

    return render(request, 'main/onboarding_step3.html', {
        'item': item,
        'presets': PRESET_TAGS,
        'custom_schema': profile.custom_tag_schema or {},
    })

# ==============================================================================
# AI Background Removal API (remove_bg_api)
# Purpose: Strips photo backgrounds via rembg + Pillow into transparent PNGs
# ==============================================================================
def remove_bg_api(request):
    if not request.user.is_authenticated or request.method != 'POST':
        return JsonResponse({'error': 'Unauthorized'}, status=401)

    uploaded_file = request.FILES.get('image')
    if not uploaded_file:
        return JsonResponse({'error': 'No image provided.'}, status=400)

    try:
        input_image = Image.open(uploaded_file).convert('RGBA')
        input_image.thumbnail((1000, 1000))
        output_image = remove(input_image, session=REMBG_SESSION)

        buffer = io.BytesIO()
        output_image.save(buffer, format='PNG')
        b64_str = base64.b64encode(buffer.getvalue()).decode('utf-8')

        return JsonResponse({'processed_image': f'data:image/png;base64,{b64_str}'})
    except Exception:
        return JsonResponse({'error': 'Could not process image. Please try another photo.'}, status=500)

# ==============================================================================
# Closet & Tagging Views (closet_view, add_item_view, tag_item_view, edit_item_tags)
# Purpose: Renders wardrobe inventory and handles item preset/custom tag updates
# ==============================================================================
def _save_item_tags(request, item, profile, redirect_to, mark_onboarded, template_name):
    # private helper function
    item_type = request.POST.get('item_type', '').strip()
    color = request.POST.get('color', '').strip()
    texture = request.POST.get('texture', '').strip()
    silhouette = request.POST.get('silhouette', '').strip()
    occasion = request.POST.get('occasion', '').strip()
    custom_tags_raw = request.POST.get('custom_tags_json', '{}').strip()

    if not item_type:
        messages.error(request, 'Please select a clothing Type!')
        return render(request, template_name, {
            'item': item,
            'presets': PRESET_TAGS,
            'custom_schema': profile.custom_tag_schema or {},
        })

    try:
        custom_tags = json.loads(custom_tags_raw) if custom_tags_raw else {}
    except json.JSONDecodeError:
        custom_tags = {}

    item.item_type = item_type
    item.color = color
    item.texture = texture
    item.silhouette = silhouette
    item.occasion = occasion
    item.custom_tags = custom_tags
    item.save()

    schema = profile.custom_tag_schema or {}
    for cat, vals in custom_tags.items():
        existing = set(schema.get(cat, []))
        for v in vals:
            existing.add(v)
        schema[cat] = sorted(list(existing))
    profile.custom_tag_schema = schema
    if mark_onboarded:
        profile.has_completed_onboarding = True
    profile.save()

    return redirect(redirect_to)


def closet_view(request):
    if not request.user.is_authenticated:
        return redirect('home')

    profile, _ = UserProfile.objects.get_or_create(user=request.user)
    items = ClothingItem.objects.filter(user=request.user).order_by('-created_at')

    items_data = []
    for item in items:
        items_data.append({
            'id': item.id,
            'image_url': item.image.url,
            'item_type': item.item_type,
            'color': item.color,
            'texture': item.texture,
            'silhouette': item.silhouette,
            'occasion': item.occasion,
            'custom_tags': item.custom_tags or {},
            'is_favorite': item.is_favorite,
        })

    return render(request, 'main/closet.html', {
        'profile': profile,
        'items_data': items_data,
        'presets': PRESET_TAGS,
        'custom_schema': profile.custom_tag_schema or {},
        'active_tab': 'closet',
    })


def add_item_view(request):
    if not request.user.is_authenticated:
        return redirect('home')

    if request.method == 'POST':
        processed_data = request.POST.get('processed_image_data', '').strip()

        if not processed_data or not processed_data.startswith('data:image/png;base64,'):
            messages.error(request, 'Please take or select a photo first!')
            return render(request, 'main/add_item.html')

        _, imgstr = processed_data.split(';base64,')
        item = ClothingItem(user=request.user)
        count = ClothingItem.objects.filter(user=request.user).count() + 1
        item.image.save(
            f"user_{request.user.id}_item_{count}.png",
            ContentFile(base64.b64decode(imgstr)),
            save=True,
        )
        return redirect('tag_item', item_id=item.id)

    return render(request, 'main/add_item.html')


def tag_item_view(request, item_id):
    if not request.user.is_authenticated:
        return redirect('home')

    item = get_object_or_404(ClothingItem, id=item_id, user=request.user)
    profile, _ = UserProfile.objects.get_or_create(user=request.user)

    if request.method == 'POST':
        return _save_item_tags(
            request, item, profile,
            redirect_to='closet',
            mark_onboarded=False,
            template_name='main/tag_item.html'
        )

    return render(request, 'main/tag_item.html', {
        'item': item,
        'presets': PRESET_TAGS,
        'custom_schema': profile.custom_tag_schema or {},
    })

def edit_item_tags_view(request, item_id):
    if not request.user.is_authenticated:
        return redirect('home')

    item = get_object_or_404(ClothingItem, id=item_id, user=request.user)
    profile, _ = UserProfile.objects.get_or_create(user=request.user)

    if request.method == 'POST':
        return _save_item_tags(
            request, item, profile,
            redirect_to='closet',
            mark_onboarded=False,
            template_name='main/edit_item_tags.html'
        )

    return render(request, 'main/edit_item_tags.html', {
        'item': item,
        'presets': PRESET_TAGS,
        'custom_schema': profile.custom_tag_schema or {},
        'selected_custom_tags': item.custom_tags or {},
    })

# ==============================================================================
# Closet AJAX Endpoints (toggle_favorite_api, delete_item_api, manage_custom_tags)
# Purpose: Handles item favoriting, deletion, and global tag schema edits
# ==============================================================================
def toggle_favorite_api(request, item_id):
    if not request.user.is_authenticated or request.method != 'POST':
        return JsonResponse({'error': 'Unauthorized'}, status=401)
    item = get_object_or_404(ClothingItem, id=item_id, user=request.user)
    item.is_favorite = not item.is_favorite
    item.save()
    return JsonResponse({'is_favorite': item.is_favorite})


def delete_item_api(request, item_id):
    if not request.user.is_authenticated or request.method != 'POST':
        return JsonResponse({'error': 'Unauthorized'}, status=401)
    item = get_object_or_404(ClothingItem, id=item_id, user=request.user)
    item.delete()
    return JsonResponse({'deleted': True})

def manage_custom_tags_api(request):
    if not request.user.is_authenticated or request.method != 'POST':
        return JsonResponse({'error': 'Unauthorized'}, status=401)

    profile, _ = UserProfile.objects.get_or_create(user=request.user)
    schema = profile.custom_tag_schema or {}
    items = ClothingItem.objects.filter(user=request.user)

    try:
        payload = json.loads(request.body.decode('utf-8'))
    except json.JSONDecodeError:
        return JsonResponse({'error': 'Invalid JSON'}, status=400)

    action = payload.get('action')
    cat = (payload.get('category') or '').strip()
    new_cat = (payload.get('new_category') or '').strip()
    opt = (payload.get('option') or '').strip()
    new_opt = (payload.get('new_option') or '').strip()

    if action == 'rename_category' and cat in schema and new_cat and new_cat != cat:
        merged = list(dict.fromkeys(schema.get(new_cat, []) + schema.pop(cat)))
        schema[new_cat] = sorted(merged)
        for item in items:
            ct = item.custom_tags or {}
            if cat in ct:
                vals = list(dict.fromkeys(ct.get(new_cat, []) + ct.pop(cat)))
                ct[new_cat] = vals
                item.custom_tags = ct
                item.save()

    elif action == 'delete_category' and cat in schema:
        del schema[cat]
        for item in items:
            ct = item.custom_tags or {}
            if cat in ct:
                del ct[cat]
                item.custom_tags = ct
                item.save()

    elif action == 'rename_option' and cat in schema and opt in schema[cat] and new_opt and new_opt != opt:
        opts = [new_opt if x == opt else x for x in schema[cat]]
        schema[cat] = sorted(list(dict.fromkeys(opts)))
        for item in items:
            ct = item.custom_tags or {}
            if cat in ct and opt in ct[cat]:
                ct[cat] = list(dict.fromkeys([new_opt if x == opt else x for x in ct[cat]]))
                item.custom_tags = ct
                item.save()

    elif action == 'delete_option' and cat in schema and opt in schema[cat]:
        schema[cat] = [x for x in schema[cat] if x != opt]
        if not schema[cat]:
            del schema[cat]
        for item in items:
            ct = item.custom_tags or {}
            if cat in ct and opt in ct[cat]:
                ct[cat] = [x for x in ct[cat] if x != opt]
                if not ct[cat]:
                    del ct[cat]
                item.custom_tags = ct
                item.save()

    profile.custom_tag_schema = schema
    profile.save()
    return JsonResponse({'custom_schema': schema})

# ==============================================================================
# Outfit Manager Views & APIs (outfit_manager_view, save_outfit_api, 
# delete_outfit_api, toggle_outfit_favorite_api, save_weekly_plan_api)
# Purpose: Powers Outfit Builder saving, outfit favorites, and weekly scheduling
# ==============================================================================
def _get_monday(ref_date):
    # private helper
    return ref_date - timedelta(days=ref_date.weekday())


def outfit_manager_view(request):
    if not request.user.is_authenticated:
        return redirect('home')

    profile, _ = UserProfile.objects.get_or_create(user=request.user)
    items = ClothingItem.objects.filter(user=request.user).order_by('-created_at')
    outfits = Outfit.objects.filter(user=request.user).prefetch_related('items').order_by('-created_at')

    items_data = [
        {
            'id': item.id,
            'image_url': item.image.url,
            'item_type': item.item_type,
            'color': item.color,
            'texture': item.texture,
            'silhouette': item.silhouette,
            'occasion': item.occasion,
            'custom_tags': item.custom_tags or {},
            'is_favorite': item.is_favorite,
        }
        for item in items
    ]

    outfits_data = [
        {
            'id': outfit.id,
            'name': outfit.name,
            'is_favorite': outfit.is_favorite,
            'tags': outfit.tags or {},
            'canvas_layout': outfit.canvas_layout or [],
            'items': [
                {
                    'id': it.id,
                    'image_url': it.image.url,
                    'item_type': it.item_type,
                    'color': it.color,
                    'occasion': it.occasion,
                }
                for it in outfit.items.all()
            ],
        }
        for outfit in outfits
    ]

    today = date.today()
    current_monday = _get_monday(today)
    plans = WeeklyPlan.objects.filter(user=request.user).select_related('outfit')
    plans_map = {}
    for p in plans:
        wk_str = p.week_start.isoformat()
        plans_map.setdefault(wk_str, {})[str(p.day_index)] = p.outfit.id

    return render(request, 'main/outfit_manager.html', {
        'active_tab': 'outfits',
        'profile': profile,
        'items_data': items_data,
        'outfits_data': outfits_data,
        'presets': PRESET_TAGS,
        'custom_schema': profile.custom_tag_schema or {},
        'current_monday': current_monday.isoformat(),
        'plans_map': plans_map,
    })


def save_outfit_api(request):
    if not request.user.is_authenticated or request.method != 'POST':
        return JsonResponse({'error': 'Unauthorized'}, status=401)

    try:
        payload = json.loads(request.body.decode('utf-8'))
    except json.JSONDecodeError:
        return JsonResponse({'error': 'Invalid JSON'}, status=400)

    name = (payload.get('name') or '').strip()
    layout = payload.get('canvas_layout') or []
    tags = payload.get('tags') or {}

    if not name:
        return JsonResponse({'error': 'Please give your outfit a name!'}, status=400)
    if not layout:
        return JsonResponse({'error': 'Add at least one item to the canvas first!'}, status=400)

    item_ids = [entry.get('item_id') for entry in layout if entry.get('item_id')]
    user_items = list(ClothingItem.objects.filter(user=request.user, id__in=item_ids))
    if not user_items:
        return JsonResponse({'error': 'No valid items selected.'}, status=400)

    outfit = Outfit.objects.create(
        user=request.user,
        name=name,
        canvas_layout=layout,
        tags=tags,
    )
    outfit.items.set(user_items)

    return JsonResponse({
        'id': outfit.id,
        'name': outfit.name,
        'is_favorite': outfit.is_favorite,
        'tags': outfit.tags,
        'canvas_layout': outfit.canvas_layout,
        'items': [
            {
                'id': it.id,
                'image_url': it.image.url,
                'item_type': it.item_type,
                'color': it.color,
                'occasion': it.occasion,
            }
            for it in user_items
        ],
    })

def toggle_outfit_favorite_api(request, outfit_id):
    if not request.user.is_authenticated or request.method != 'POST':
        return JsonResponse({'error': 'Unauthorized'}, status=401)

    outfit = get_object_or_404(Outfit, id=outfit_id, user=request.user)
    outfit.is_favorite = not outfit.is_favorite
    outfit.save()
    return JsonResponse({'is_favorite': outfit.is_favorite})


def delete_outfit_api(request, outfit_id):
    if not request.user.is_authenticated or request.method != 'POST':
        return JsonResponse({'error': 'Unauthorized'}, status=401)

    outfit = get_object_or_404(Outfit, id=outfit_id, user=request.user)
    outfit.delete()
    return JsonResponse({'deleted': True})

def save_weekly_plan_api(request):
    if not request.user.is_authenticated or request.method != 'POST':
        return JsonResponse({'error': 'Unauthorized'}, status=401)

    try:
        payload = json.loads(request.body.decode('utf-8'))
    except json.JSONDecodeError:
        return JsonResponse({'error': 'Invalid JSON'}, status=400)

    week_str = payload.get('week_start')
    day_idx = payload.get('day_index')
    outfit_id = payload.get('outfit_id')

    try:
        wk_date = date.fromisoformat(week_str)
        day_num = int(day_idx)
    except (TypeError, ValueError):
        return JsonResponse({'error': 'Invalid date or day'}, status=400)

    if not outfit_id:
        WeeklyPlan.objects.filter(user=request.user, week_start=wk_date, day_index=day_num).delete()
        return JsonResponse({'cleared': True})

    outfit = get_object_or_404(Outfit, id=outfit_id, user=request.user)
    WeeklyPlan.objects.update_or_create(
        user=request.user,
        week_start=wk_date,
        day_index=day_num,
        defaults={'outfit': outfit},
    )
    return JsonResponse({'saved': True, 'outfit_id': outfit.id})


# ==============================================================================
# Profile & Scrap Book Views (profile_view, scrapbook_view)
# Purpose: Renders user profile stats (FR-11) and static Scrap Book placeholder
# ==============================================================================
def profile_view(request):
    if not request.user.is_authenticated:
        return redirect('home')

    profile, _ = UserProfile.objects.get_or_create(user=request.user)
    return render(request, 'main/profile.html', {
        'active_tab': 'profile',
        'profile': profile,
    })

def scrapbook_view(request):
    if not request.user.is_authenticated:
        return redirect('home')
    return render(request, 'main/work_in_progress.html', {'page_name': 'Scrap Book'})