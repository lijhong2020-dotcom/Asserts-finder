

---

# Asset Finder Design System

**Version:** 1.0  
**Status:** Draft

---

# 1. Product Identity

## Product Positioning

Asset Finder is a lightweight design productivity tool.

It helps users quickly search, manage and reuse design assets.

The product focuses on:

- Speed
- Minimal interaction
- Local-first workflow
- Batch operation
- AI-friendly architecture

Asset Finder is NOT:

- A marketplace
- A SaaS platform
- A creative community
- A content platform

It is a personal/team productivity tool.

---

# 2. Design Philosophy

## Core Principle

The interface should help users complete tasks faster.

Every component should answer:

> Does this help users find or use assets faster?

If the answer is no, remove it.

---

## Design Keywords

### Friendly

The interface should feel approachable and easy to understand.

Avoid:

- Complex enterprise feeling
- Developer-only interface
- Overly technical presentation

---

### Minimal

Reduce unnecessary elements.

Avoid:

- Excessive text
- Decorative sections
- Marketing content

---

### Professional

Maintain a reliable working environment.

Prioritize:

- Clear hierarchy
- Consistent components
- Predictable interaction

---

### Efficient

The user journey should be:

Open → Search → Select → Use

---

# 3. Visual Direction

## Design Inspiration

Inspired by:

- Adobe Express
- Raycast
- Figma Assets
- macOS Finder

---

## Overall Feeling

Asset Finder should feel like:

> A creative productivity workspace.

Not:

- A marketplace
- A social platform
- A subscription product

---

# 4. Color System

## Primary Color

Indigo

Value:

#4F46E5

Usage:

- Primary buttons
- Active navigation
- Selected states
- Important actions

---

## Background Color

Value:

#F8F8F8

Usage:

- Main page background

---

## Surface Color

Value:

#FFFFFF

Usage:

- Cards
- Panels
- Containers

---

## Border Color

Value:

#E2E8F0

Usage:

- Card borders
- Input borders
- Dividers

---

## Primary Text

Value:

#1A1C1C

Usage:

- Page titles
- Main content

---

## Secondary Text

Value:

#64748B

Usage:

- Description
- Metadata
- Labels

---

# 5. Typography

## Font

Primary:

Inter

Alternative:

SF Pro Display

---

## Typography Scale

## Display

48px

Weight:

700

Usage:

Homepage title

---

## Heading

32px

Weight:

600

Usage:

Page title

---

## Title

20px

Weight:

500-600

Usage:

Section title

---

## Body

16px / 14px

Weight:

400

Usage:

Normal text

---

## Metadata

12px

Weight:

400

Usage:

- Tags
- Labels
- Secondary information

---

# 6. Layout System

## Spacing System

Use 8pt spacing system.

Base scale:

4

8

16

24

32

48

64

---

## Border Radius

Small:

8px

Card:

16px

Large Container:

20-24px

---

## Layout Principle

Use:

- Large whitespace
- Clear hierarchy
- Simple structure

Avoid:

- Dense dashboards
- Excessive information display

---

# 7. Global Component Library

---

# Button Component

## Primary Button

Used for:

- Open Selected
- Copy SVG
- Confirm actions

Style:

- Indigo background
- White text
- Rounded corners

---

## Secondary Button

Used for:

- Upload image
- Secondary actions

Style:

- Light background
- Border

---

## Ghost Button

Used for:

- Back navigation
- Minor actions

---

# Search Input Component

The most important shared component.

Used by:

- Logo Search
- Image Search
- Icon Library

Requirements:

- Large input area
- Clear placeholder
- Keyboard friendly
- Fast access

---

# Image Input Component

Used by:

- Logo Search
- Image Search

Supports:

- Paste image
- Upload image
- Drag and drop image

Purpose:

Allow users to search through screenshots.

---

# Tag Component

Used by:

Icon Library.

Example:

[Navigation]

[Finance]

[Technology]

Requirements:

- Add tag
- Remove tag
- Searchable

---

# Card Component

Used for:

- Homepage tools
- Icon cards

Style:

- White background
- Soft border
- Rounded corners

Hover:

- Slight elevation
- Shadow increase

---

# 8. Navigation System

## Global Navigation

Structure:

Asset Finder

- Logo Search
- Image Search
- Icon Library

---

## Navigation Rules

Keep:

- Product name
- Tool switching

Remove:

- Login
- User avatar
- Profile
- Subscription
- Workspace

Reason:

Asset Finder is a productivity tool.

---

# 9. Homepage Design

## Purpose

Homepage is a tool launcher.

The user should:

Open → Select Tool → Start Working

---

## Structure

Asset Finder

[Logo Search]

[Image Search]

[Icon Library]

---

## Tool Card

Each card contains:

- Icon
- Tool name
- Short description

---

## Remove

Do not include:

- Hero marketing section
- Feature introduction
- Recent assets
- Premium plan
- User information
# 10. Search Utility Page Template

Used by:

- Logo Search
- Image Search

These two modules share the same interaction pattern.

The purpose is:

> Search and generate actionable results.

They are NOT asset browsing pages.

---

# Layout Structure

```
Header

↓

Search Input

↓

Image Input Area

↓

Search Engine Selector

↓

Result List

↓

Action Bar
```

---

# Search Input

Requirements:

Support:

- Text input
- Multiple keywords
- Natural language input

The system should parse:

- Line breaks
- Commas
- Chinese commas
- Dashes
- Spaces
- Other common separators

---

# Image Input Area

Purpose:

Allow users to search using screenshots.

Support:

- Paste image
- Upload image
- Drag and drop image

Do not create:

- Asset upload management
- File storage system

---

# Search Engine Selector

Used by:

- Logo Search
- Image Search

Options:

- Google
- Baidu

Default:

Google

---

# Result List

The result should be simple and functional.

Each item contains:

- Checkbox
- Name
- Action button

Example:

```
☐ Apple        Open

☐ Google       Open

☐ Microsoft    Open
```

---

# Action Bar

Contains:

- Select All
- Open Selected

---

# 11. Logo Search Design

## Product Purpose

Batch search company logos.

---

## Interaction Model

Search Utility.

Workflow:

```
Input company names

↓

Parse names

↓

Select results

↓

Open search pages
```

---

## Input Methods

Support:

- Text input
- Screenshot paste
- Image upload
- Drag image

---

## Search Behavior

Default query:

Company name + logo + transparent png

Example:

```
Apple logo transparent png
```

---

## Search Engine

Support:

- Google
- Baidu

---

## Result Display

Display:

- Company name
- Open button
- Checkbox

Do NOT display:

- Logo preview
- File information
- File size
- Modified date
- URL input

Reason:

Logo Search is a search utility, not a logo database.

---

# 12. Image Search Design

## Product Purpose

Search reference images.

---

## Interaction Model

Same as Logo Search.

The interface should remain consistent.

---

## Input Methods

Support:

- Text search
- Paste screenshot
- Upload image
- Drag image

---

## Search Engine

Support:

- Google
- Baidu

---

## Remove

Do not include:

- URL search
- Image marketplace layout
- Popular images
- History
- Recommendation sections

---

# 13. Icon Library Design

## Product Purpose

Browse and reuse local SVG assets.

Icon Library is an Asset Browser.

It is different from Logo Search and Image Search.

---

# Resource Management

SVG files are stored locally.

Example:

```
assets/icons/
```

Database stores metadata only:

- File path
- Name
- Group
- Tags

SVG files are NOT uploaded through the interface.

---

# Icon Library Layout

Structure:

```
Header

↓

Search

↓

Group Sidebar

↓

Icon Grid
```

---

# Sidebar

Sidebar represents icon folders/groups.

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

Do NOT use:

- Styles
- Popular
- Recently Added
- Premium
- Categories

unless added intentionally later.

---

# Icon Grid

The main content area uses a grid layout.

Each icon card contains:

- SVG Preview
- Icon Name
- Group
- Tags
- Copy SVG button

---

# Icon Card

Example:

```
----------------

      SVG


      Home


   [Navigation]


       Copy SVG

----------------
```

---

# Copy SVG

This is the primary action of Icon Library.

User flow:

```
Find Icon

↓

Click Copy SVG

↓

Paste into PowerPoint/Figma
```

Requirements:

- One click operation
- Preserve vector format
- Remain editable

---

# Icon Detail Page

Clicking an icon opens a detail page.

Contains:

## Preview

Large SVG preview.

## Information

- Name
- Group
- Tags

## Actions

- Copy SVG
- Add Tag
- Remove Tag

---

# Tag Management

Users can:

- Add tags
- Delete tags

Tags are searchable.

Example:

```
[Finance ×]

[Technology ×]

[Arrow ×]
```

---

# 14. Product Constraints For AI Development

When generating or modifying UI, follow these rules.

---

# Never Add

Do NOT create:

## User System

- Login
- Register
- Avatar
- Profile

---

## SaaS Features

- Subscription
- Premium
- Upgrade
- Pricing

---

## Cloud Features

- Upload management
- Cloud storage
- Sync

---

## Marketplace Features

- Popular assets
- Community
- Recommendations

---

# Always Prioritize

The product should optimize:

1. Search speed
2. Minimal clicks
3. Batch operations
4. Asset reuse

---

# 15. Development Principle

The UI should be implemented with reusable components.

Prefer:

- Shared components
- Clear naming
- Simple state management
- Maintainable structure

Avoid:

- Duplicate pages
- One-off components
- Unnecessary complexity

---

# Final Design Principle

Asset Finder should feel like:

> Adobe Express visual quality + Raycast efficiency + Figma asset workflow.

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

# End of Design System