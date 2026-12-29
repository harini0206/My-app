# Visora Production Deployment, Backup & Release Guide

## 1. Pre-Deployment Checklist

1. **Environment Configuration**
   - Copy `backend/.env.production.example` to `backend/.env` on the production server.
   - Set `NODE_ENV=production`, `USE_IN_MEMORY_DB=false`, and `SEED_DEMO_DATA=false`.
   - Generate a strong `JWT_SECRET` (at least 64 random characters).
   - Restrict `CORS_ORIGIN` to the exact production origin(s) of the admin dashboard and web app.
   - Configure `MONGODB_URI` to point to a managed MongoDB replica set (e.g., MongoDB Atlas) with TLS enabled.
   - Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, and `EMAIL_FROM` for transactional email delivery (verification, password reset, and notifications).
   - Copy `admin-dashboard/.env.production.example` to `admin-dashboard/.env.production` and set `VITE_API_BASE_URL` to the production HTTPS API URL.

2. **Android Signing**
   - Copy `mobile-app/android/key.properties.example` to `mobile-app/android/key.properties` (excluded from Git).
   - Generate an upload keystore if one does not exist:
     ```bash
     keytool -genkey -v -keystore mobile-app/android/app/upload-keystore.jks -keyalg RSA -keysize 2048 -validity 10000 -alias visora-upload
     ```
   - `mobile-app/android/app/build.gradle.kts` automatically uses `key.properties` for release signing when present.

## 2. Building Production Artifacts

### Backend
```bash
cd backend
npm ci --omit=dev
NODE_ENV=production node src/server.js
```
Run behind a process manager (such as `pm2` or `systemd`) and a TLS-terminating reverse proxy (such as Nginx, Caddy, or a cloud load balancer).

### React Admin Dashboard
```bash
cd admin-dashboard
npm ci
npm run build
```
Serve `admin-dashboard/dist/` from a static host or CDN with HTTPS and SPA fallback to `index.html`.

### Flutter Web & Android
```bash
cd mobile-app
flutter pub get
flutter build web --release
flutter build apk --release
flutter build appbundle --release
```
- **Web output:** `mobile-app/build/web/`
- **Android APK:** `mobile-app/build/app/outputs/flutter-apk/app-release.apk`
- **Android AAB:** `mobile-app/build/app/outputs/bundle/release/app-release.aab`

## 3. Database Backup & Recovery

1. **Automated Daily Backups**
   - Enable continuous cloud snapshots on your MongoDB cluster, or schedule daily `mongodump` jobs:
     ```bash
     mongodump --uri="$MONGODB_URI" --archive="visora-$(date +%F).gz" --gzip
     ```
2. **Retention & Off-Site Storage**
   - Retain daily backups for at least 14 days and weekly backups for 90 days in encrypted object storage.
3. **Restore Verification**
   - Periodically test restoration into a staging database:
     ```bash
     mongorestore --uri="$STAGING_MONGODB_URI" --archive="visora-YYYY-MM-DD.gz" --gzip --drop
     ```

## 4. Verified Capabilities

- **Authentication & Email Workflows:** Registration, login, JWT session management, email verification, forgot-password, and password-reset flows.
- **Visitor & Guard Operations:** Visitor registration, history filtering/pagination, time-limited QR pass generation/verification, guard shift management, and check-in/check-out.
- **Safety & Community Modules:** Emergency SOS alerts, security incident reporting, notifications, resident directory, announcements, complaints, help requests, parking slot allocation, global search, reports/exports, and offline sync queue.
- **Role-Based Access Control:** Enforced across Resident, Security Guard, and Administrator roles.

## 5. Known Limitations

- **Android Release Signing:** The local Android APK/AAB builds use debug signing until a production upload keystore is configured in `mobile-app/android/key.properties`.
- **SMTP & Push Providers:** Real email delivery requires valid production SMTP credentials; without them, email-dependent flows cannot deliver externally.
- **Local Test Database:** Automated tests and local smoke runs use `mongodb-memory-server`; production requires an external MongoDB instance with `USE_IN_MEMORY_DB=false`.
