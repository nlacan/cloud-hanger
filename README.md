# CloudHanger

**CloudHanger** is a mobile-first digital wardrobe and outfit planning web application built with **Django**, **SQLite**, **Vanilla JavaScript**, and **CSS3**. Users can digitize clothing items with automatic background removal (`rembg`), organize items with preset and custom tags, build outfits on an interactive drag-and-drop canvas, and plan weekly looks.

---

## Features

### Level 1 (Fully Implemented)
* **User Authentication & 3-Step Onboarding:** Account registration, login/logout, interactive circular avatar pan-and-zoom cropper, first-item upload, and guided tagging.
* **AI Background Removal:** Automatically strips backgrounds from uploaded clothing photos (`rembg` + `Pillow`) into transparent PNG cutouts.
* **Digital Closet & Categorization:** Organizes wardrobe items into **Tops**, **Bottoms**, **Shoes**, and **Accessories** with a 2x2 overview grid, 3x5 zoomed category view, and horizontal item detail carousel.
* **Flexible Tagging & Multi-Tag Filtering:** Supports preset tags (`Color`, `Texture`, `Silhouette`, `Occasion`), user-defined custom tag categories/options, global tag renaming/deletion, favoriting, and real-time multi-tag filtering.
* **Interactive Outfit Builder & Saved Outfits:** Drag-and-drop square canvas with a selectable layers sidebar, custom outfit naming, flying save animation, and exact miniature canvas snapshots in the **Saved** tab.
* **Progressive Web App (PWA) Support:** Installable to iOS/mobile Home Screens via `manifest.json` and `sw.js` for a full-screen app experience.

### Level 2 (Prototype Interface)
* **Outfit Randomizer (`Give me an outfit!`):** Modal interface allowing users to generate random outfits with optional tag priorities (`FR-8`).
* **Weekly Outfit Planner (`Calendar`):** `M–S` 7-day weekly schedule grid for assigning saved outfits to days of the week (`FR-9`).
* **Wear Logging (`Log Worn`):** Action button inside the item detail carousel to log a garment as worn for the day (`FR-7`).
* **Donation Sorter (`Donations`):** Swipe-based sorting popup (`Swipe Left to Donate, Swipe Right to Keep`) (`FR-10`).
* **Profile & Wardrobe Stats:** User profile overview with a mock **Color Analysis** pie chart, **Frequently Worn Items**, and **Tags Breakdown** bar graph (`FR-11`).

---

## Tech Stack

* **Backend:** Python 3, Django 6, SQLite
* **Image Processing:** `rembg`, `Pillow`
* **Frontend:** HTML5, Modular CSS3, Vanilla JavaScript (Pointer Events API, Fetch API)
* **PWA:** Web App Manifest (`manifest.json`) & Service Worker (`sw.js`)

---

## Project Structure

```text
cloud_hanger/
├── manage.py
├── db.sqlite3
├── media/                          # User avatars and background-removed clothing cutouts
├── main/
│   ├── models.py                   # UserProfile, ClothingItem, Outfit, WeeklyPlan
│   ├── views.py                    # Auth, onboarding, AI bg removal, CRUD & JSON APIs
│   ├── urls.py                     # Page routes, REST endpoints, and /sw.js
│   └── templates/
│       ├── sw.js                   # Service worker served at root scope
│       └── main/
│           ├── base.html           # Auth & onboarding layout shell
│           ├── app_base.html       # Main app shell with arched bottom nav & Menu modal
│           ├── landing.html        # Welcome screen
│           ├── login.html          # Login form
│           ├── register.html       # Registration form
│           ├── onboarding_step1.html
│           ├── onboarding_step2.html
│           ├── onboarding_step3.html
│           ├── closet.html         # 2x2 closet, 3x5 zoom, carousel, filter & Donations modal
│           ├── add_item.html       # New clothing upload & background removal
│           ├── tag_item.html       # Tagging screen for newly added items
│           ├── edit_item_tags.html # Tag editor for existing closet items
│           ├── outfit_manager.html # 3-tab Builder, Weekly Calendar & Saved Outfits
│           ├── profile.html        # Profile banner & Wardrobe Stats analytics modal
│           └── scrapbook.html      # Scrap Book placeholder screen
└── static/
    ├── manifest.json               # PWA manifest
    ├── sw.js                       # Service worker asset
    ├── css/
    │   ├── base.css                # Color palette variables, fonts & cloud animations
    │   ├── auth.css                # Onboarding, avatar cropper & custom tag modal styles
    │   ├── nav.css                 # Arched bottom navbar & Menu popup styles
    │   ├── closet.css              # Closet cards, tile animations, carousel & drawers
    │   ├── outfits.css             # Builder canvas, layers list, calendar & saved cards
    │   └── profile.css             # Profile cards & mock analytics charts
    ├── js/
    │   ├── closet.js               # Filtering, carousel, global tag manager & modals
    │   ├── tag_picker.js           # Custom tag dropdowns & inline option editor
    │   └── outfit_manager.js       # Canvas drag/drop, randomizer, save animation & planner
    └── images/
        └── CloudHangerIcon.png
```

---

## Local Setup & Running Instructions

1. **Clone the repository and navigate to the project directory:**
   ```bash
   cd cloud_hanger
   ```

2. **Create and activate a Python virtual environment:**
   ```bash
   python3 -m venv venv
   source venv/bin/activate
   ```

3. **Install required dependencies:**
   ```bash
   pip install django pillow rembg onnxruntime
   ```

4. **Apply database migrations:**
   ```bash
   python manage.py makemigrations
   python manage.py migrate
   ```

5. **Run the development server:**
   ```bash
   python manage.py runserver
   ```

6. **Open the app:**
   * Open **`http://127.0.0.1:8000`** in any web browser (Chrome, Safari, Edge, or Firefox).
   * **Recommended Mobile View:** Use browser Device Emulation (`Cmd + Option + I` then `Cmd + Shift + M` on Mac, or `F12` then `Ctrl + Shift + M` on Windows/Linux) or the **macOS iPhone Simulator** (Safari -> Share -> **Add to Home Screen** for full-screen PWA mode).


*(To reset the database for a fresh demo run, execute `python manage.py flush --no-input`.)*
