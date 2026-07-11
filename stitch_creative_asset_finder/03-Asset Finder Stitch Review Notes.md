

**Version:** 1.0  
**Status:** Draft

---

# 1. Purpose

This document records the review results of Google Stitch generated designs.

Stitch provides visual inspiration and initial UI exploration.

However:

Product logic must follow:

- Product Blueprint
- Design System

Stitch output should not override product requirements.

---

# 2. Overall Review

## Current Stitch Strengths

Keep:

- Clean visual language
- Soft minimalism
- Indigo color system
- Rounded cards
- Large whitespace
- Modern SaaS-like UI quality

The visual direction is aligned with Asset Finder.

---

## Main Issue

Stitch tends to interpret Asset Finder as:

- A SaaS platform
- A creative marketplace
- An online asset management product

This is incorrect.

Asset Finder should be:

> A lightweight internal productivity tool.

---

# 3. Global Components Review

---

# Remove User System

Delete:

- Login
- Register
- Avatar
- User profile
- Account menu

Reason:

Asset Finder does not require user identity management in MVP.

---

# Remove SaaS Elements

Delete:

- Pro Plan
- Premium
- Upgrade
- Pricing
- Subscription

Reason:

Asset Finder is not a commercial SaaS platform.

---

# Remove Marketplace Elements

Delete:

- Popular assets
- Trending assets
- Community
- Recommendations
- Collections

Reason:

Users are searching their own design resources.

---

# Remove Cloud Management

Delete:

- Upload asset system
- Cloud storage
- Online asset manager

Reason:

Assets are managed locally.

SVG files are stored in project folders.

---

# 4. Homepage Review

## Current Direction

The simplified launcher concept is correct.

Keep:

- Asset Finder title
- Three tool cards

---

## Required Structure

Homepage should only contain:

```
Asset Finder


Logo Search


Image Search


Icon Library
```

---

## Remove

Do not include:

- Welcome message
- User name
- Recent assets
- Quick actions
- Statistics
- Marketing description

---

# 5. Logo Search Review

## Current Direction

Mostly correct.

Logo Search should remain a Search Utility.

---

# Keep

Keep:

- Search input
- Text parsing
- Google/Baidu selector
- Result list
- Checkbox
- Open button
- Open Selected

---

# Remove

Remove:

- URL search
- Logo database feeling
- Logo preview cards
- File information

Do not show:

- File size
- Path
- Modified date

---

# Required User Flow

```
Input company names

↓

Parse names

↓

Select companies

↓

Open search results
```

---

# 6. Image Search Review

## Current Issue

Stitch often designs Image Search as:

- Image marketplace
- Stock photo platform
- AI visual search tool

This is incorrect.

---

# Required Direction

Image Search should share the same template as Logo Search.

Difference:

Logo Search:

Search logos

Image Search:

Search images

---

# Keep

- Text input
- Paste image
- Upload image
- Drag image
- Google/Baidu selector
- Result list

---

# Remove

Remove:

- URL search
- Popular searches
- Image recommendations
- History
- Image collections

---

# 7. Icon Library Review

## Current Direction

The grid-based design is correct.

This is the only module that should behave like an asset browser.

---

# Keep

Keep:

- Search bar
- Grid layout
- Icon cards
- SVG preview

---

# Modify Sidebar

Current:

- Styles
- Categories
- Popular
- Recently Added

Replace with:

Folder-based groups.

Example:

```
Icon Groups


BCG Style

BCGX Style

New Template

Country Flags

Minimal
```

---

# Icon Card Requirements

Each card must contain:

- SVG preview
- Icon name
- Group
- Tags
- Copy SVG button

---

# Copy SVG Requirement

Copy SVG is the primary action.

User flow:

```
Find Icon

↓

Copy SVG

↓

Paste into PowerPoint/Figma
```

The user should not need:

- Download
- Open file
- Find source folder

---

# 8. Icon Detail Page Requirement

Current Stitch version focuses only on cards.

Required:

Click icon card → Open detail page.

Detail page contains:

## Preview

Large SVG preview.

## Metadata

- Name
- Group
- Tags

## Actions

- Copy SVG
- Add Tag
- Remove Tag

---

# 9. Component Consistency Rules

The following components should be shared:

## Search Component

Used by:

- Logo Search
- Image Search
- Icon Library

---

## Button Component

Used by:

- Open Selected
- Copy SVG

---

## Tag Component

Used by:

Icon Library

---

## Card Component

Used by:

- Homepage cards
- Icon cards

---

# 10. Product Philosophy Reminder

Before adding any new component, ask:

"Does this help users find or use assets faster?"

If no:

Do not add it.

---

# 11. Final Target

The final product should feel like:

Adobe Express:

Visual quality

Raycast:

Efficiency

Figma Assets:

Resource workflow

---

The final experience:

```
Open

↓

Choose Tool

↓

Find Asset

↓

Use Immediately
```

---

# End of Stitch Review Notes