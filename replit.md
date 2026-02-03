# VenueVue - Social Presence Platform

## Overview
VenueVue is a social presence and real-time connection platform that connects users at physical locations through check-ins, status sharing, and nearby interactions. It simulates beacon-based presence using manual check-ins with auto-expiry. The project aims to be a leading platform for real-time social interaction in physical spaces, enhancing local discovery and community engagement within event venues, hospitality, and social networking sectors.

## User Preferences
I prefer iterative development with a focus on delivering core functionalities first, then refining and adding features. I appreciate clear, concise explanations and direct communication. Please ask for clarification if any instructions are unclear. I prioritize clean code and well-structured solutions.

## System Architecture
VenueVue adopts a mobile-first design with a premium dark theme inspired by modern social platforms like Instagram and Tinder, featuring a fixed bottom navigation and sticky gradient headers with glassmorphism. UI elements utilize PS5 Activity Cards design language, including neon glow effects and story pulse animations.

Key features and architectural decisions include:
-   **Authentication & User Management**: Session-based authentication, customizable profiles, and privacy controls.
-   **Venue Interaction**: Manual and QR-based check-ins with status messages and social tags, supporting various "modes" (e.g., Party, Chill).
-   **Real-time Social Features**: Guest feeds, reactions (Wave, Like, Say Hi), in-venue messaging, and a "Profile Boost" feature.
-   **Advanced Social Dynamics**: Mutual matching dating mode, follow system, "Recently Met" tracking, and permission-based messaging.
-   **Content Sharing**: 24-hour expiring "Tonight's Look Stories" and a photo gallery with upload capabilities.
-   **Events & Reservations**: Venue-hosted events with RSVP and reservation functionalities.
-   **Mapping**: Interactive map displaying venues, auto-centering on user location, and address autocomplete.
-   **Admin & Venue Management**: Role-based access control (RBAC) with dedicated dashboards for admin and venue owners, offering analytics and operational modules.
-   **Monetization**: Integrated payments for boosts, story packs, and venue subscriptions.
-   **System Design Choices**: Server-side pagination, filtering, and sorting for scalable APIs. Whitespace sanitization for input fields. Consistent application of PS5 Activity Cards design system and centralized CSS design tokens for styling. A modular camera system with filters and adjustments is integrated for story creation. Admin settings are comprehensive, covering notifications, security, data management, and general platform configurations.

## External Dependencies
-   **Frontend Framework**: React
-   **Styling**: Tailwind CSS, shadcn/ui components
-   **Mapping**: Google Maps via @react-google-maps/api
-   **Backend**: Node.js, Express
-   **State Management**: TanStack Query
-   **Routing**: Wouter
-   **Database**: PostgreSQL with Drizzle ORM
-   **Payments**: Stripe
-   **Image Upload**: Multer