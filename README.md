# Palixia Android

Native Android app for Palixia, built with Expo, React Native, TypeScript and Supabase.

## Current foundation
- Supabase email/password sign-in and account registration
- Session persistence on device
- Home feed from the existing `book_cards` view
- Discover/search against the existing book catalogue
- Community feed using visible posts
- Personal bookmark library
- Profile and sign-out

## Local setup
1. Install Node.js LTS and Git.
2. Clone this repository and run `npm install`.
3. Copy `.env.example` to `.env`.
4. Set `EXPO_PUBLIC_SUPABASE_URL` to `https://anuwewysvhxfsjksqexn.supabase.co`.
5. Set `EXPO_PUBLIC_SUPABASE_ANON_KEY` to the Palixia project's public anon/publishable key. Never use a service-role or secret key in this app.
6. Run `npx expo start` and open it with Expo Go or an Android development build.

## Android APK
An installable APK has not been built yet. After testing on a real Android device, configure an Expo EAS project and build with an APK preview profile. EAS requires the project owner's Expo account authorization.

## Security
The app uses only the Supabase public client key. Database access remains governed by the existing Supabase Row Level Security policies. No production database schema or policy changes are made by this repository.
