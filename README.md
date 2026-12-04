# Palixia Android

Native Android app for Palixia built with Expo, React Native, TypeScript and Supabase.

## Setup
1. Install Node.js LTS.
2. Run `npm install`.
3. Copy `.env.example` to `.env` and add the Palixia Supabase URL and publishable/anon key.
4. Run `npx expo start`.

## APK
Install EAS CLI, sign in, then run `eas build --platform android --profile preview`.

This repository is the native app project. An APK is not yet built; it requires an authenticated EAS build and device testing.