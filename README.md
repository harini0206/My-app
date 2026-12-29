# Visora — Smart Neighbourhood Visitor Log Management System

Visora is a full-stack Smart Neighbourhood Visitor Log Management System designed for gated communities, residential societies, and smart neighbourhoods. It connects residents, security guards, and community administrators through a unified platform.

## Architecture

- **`backend/`** — Node.js + Express + MongoDB (Mongoose) REST API with JWT authentication, role-based access control (`resident`, `guard`, `admin`), QR/passcode visitor verification, pre-approval workflows, and real-time stats.
- **`admin-dashboard/`** — React + Vite + Tailwind CSS Admin Dashboard for society administrators to monitor live gate activity, manage residents & guards, review visitor logs, and handle security alerts.
- **`mobile-app/`** — Flutter (Android & Web) application for Residents (pre-approve visitors, generate QR/6-digit passcodes, view visit history, approve/deny walk-ins) and Security Guards (scan/verify passes, log walk-in entries, check-out visitors).
- **`docs/`** — System architecture, API documentation, and setup guides.

## Quick Start

### 1. Backend (`backend/`)
```powershell
cd backend
copy .env.example .env
npm install
npm run dev
```
> **Note:** If a local MongoDB daemon (`mongod`) is not running, set `USE_IN_MEMORY_DB=true` in `backend/.env` (enabled by default in `.env.example` for zero-config local startup) to automatically boot an in-memory MongoDB instance with seeded demo data.

### 2. Admin Dashboard (`admin-dashboard/`)
```powershell
cd admin-dashboard
copy .env.example .env
npm install
npm run dev
```

### 3. Flutter App (`mobile-app/`)
```powershell
cd mobile-app
flutter pub get
flutter run -d chrome --web-port=8080
```

## Demo Credentials (Seeded in Dev Mode)
- **Admin:** `admin@visora.app` / `Visora@123`
- **Guard:** `guard@visora.app` / `Visora@123`
- **Resident:** `resident@visora.app` / `Visora@123`
