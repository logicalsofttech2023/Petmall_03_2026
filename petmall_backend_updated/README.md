# Petmall Backend (Node + Express + MySQL)

## Setup
1. XAMPP me MySQL start karo
2. `.env` me DB_PASSWORD (XAMPP default: khali) aur JWT secrets set karo
3. `npm install`
4. `npm run migrate`      (tables banata hai)  -- ya database/schema.sql phpMyAdmin me run karo
5. `npm run seed:admin`   (superadmin banata hai)
6. `npm run dev`          (http://localhost:5000/api/health)

## Rules
- India (OTP_LOGIN_COUNTRIES=IN in .env): register me OTP nahi (name, email, phone, pin). Login: mobile OTP
- Baaki duniya ki har country (ISO-2, GET /api/meta/countries): register me postal code + email + password. Login: email + password
- Admin: POST /api/admin/auth/login (email + password)

## Structure (MVC)
```
src/
├── config/        db.js, env.js
├── models/        user.model.js, otp.model.js, refreshToken.model.js   (sirf SQL)
├── services/      auth.service.js, admin.service.js, otp.service.js, token.service.js (business logic)
├── controllers/   user.controller.js, admin.controller.js              (request/response)
├── routes/        user.routes.js, admin.routes.js, index.js
├── validators/    user.validator.js, admin.validator.js
├── middlewares/   auth.js, validate.js, rateLimit.js, error.js
└── utils/         AppError, asyncHandler, countries, phone
```
Flow: route -> validator -> controller -> service -> model -> MySQL
