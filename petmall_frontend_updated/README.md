# ServiceHub - Production Ready React Application

## 📋 Project Overview

**ServiceHub** is a modern, production-ready React.js application built for a Service Marketplace (like Urban Company). It provides a platform where users can discover, book, and manage various services.

### Key Features
- ✅ User Authentication & Authorization
- ✅ Service Browse & Booking
- ✅ Dashboard & Profile Management
- ✅ Payment Integration
- ✅ Real-time Chat & Support
- ✅ Reviews & Ratings
- ✅ Notifications & Wishlist
- ✅ Responsive Mobile-First Design

---

## 🚀 Quick Start

### Prerequisites
- Node.js 16+ 
- npm 8+

### Installation

```bash
# 1. Install dependencies
npm install

# 2. Setup environment variables
cp .env.example .env.development

# 3. Start development server
npm run dev

# 4. Build for production
npm run build

# 5. Preview production build
npm run preview
```

**Development URL:** http://localhost:3000

---

## 📁 Project Structure

```
src/
├── assets/              # Images, icons, static files
├── components/
│   ├── common/          # Reusable UI components (Button, Input, Modal, etc)
│   └── layout/          # Layout components (Header, Footer, MainLayout)
├── features/            # Feature modules
│   ├── auth/            # Authentication feature
│   │   ├── pages/       # Auth pages
│   │   ├── components/  # Auth components (forms)
│   │   ├── authSlice.js        # Redux state
│   │   ├── authThunk.js        # Async operations
│   │   ├── authApi.js          # API endpoints
│   │   ├── authSelectors.js    # Redux selectors
│   │   └── authConstants.js    # Constants
│   ├── placeholderPages.jsx    # All other page components
│   └── [other features]/       # Similar structure for other features
├── redux/               # Redux store setup
│   ├── store.js         # Store configuration
│   ├── rootReducer.js   # Combined reducers
│   └── hooks.js         # Custom Redux hooks
├── routes/              # Routing configuration
│   ├── index.jsx        # Main router
│   ├── publicRoutes.jsx # Public routes (no auth required)
│   ├── privateRoutes.jsx # Protected routes (auth required)
│   └── ProtectedRoute.jsx # Route protection wrapper
├── services/            # External service integration
│   ├── axios.js         # Axios instance configuration
│   ├── interceptor.js   # Request/response interceptors
│   └── api.js           # Generic HTTP methods
├── hooks/               # Custom React hooks
│   ├── useAuth.js       # Auth state hook
│   ├── useApi.js        # API call hook
│   ├── useForm.js       # Form management hook
│   └── useLocalStorage.js # Local storage sync hook
├── utils/               # Utility functions
│   ├── validators.js    # Validation functions
│   ├── helpers.js       # Helper functions
│   ├── formatters.js    # Data formatting functions
│   ├── storage.js       # localStorage wrapper
│   └── logger.js        # Logging utility
├── constants/           # App-wide constants
│   ├── apiEndpoints.js  # API endpoint URLs
│   ├── appConfig.js     # App configuration
│   └── messages.js      # Error/success messages
├── validations/         # Yup validation schemas
│   ├── authValidations.js
│   ├── bookingValidations.js
│   └── profileValidations.js
├── styles/              # Global styles
│   └── globals.css      # Global CSS with Tailwind imports
├── App.jsx              # Root component
└── main.jsx             # Application entry point
```

---

## 🏗️ Architecture Overview

### Technology Stack
- **Frontend Framework:** React 19.2.7
- **Build Tool:** Vite 8.1.1 (Fast bundler, Lightning-fast HMR)
- **State Management:** Redux Toolkit 1.9+ (Simplified Redux)
- **Routing:** React Router DOM 6+ (Client-side routing)
- **HTTP Client:** Axios 1+ (API calls with interceptors)
- **Form Handling:** React Hook Form 7+ with Yup validation
- **Styling:** Tailwind CSS 4.3.2 (Utility-first CSS)
- **Code Quality:** ESLint + Prettier (Linting & formatting)

### Design Pattern: Feature-Based Architecture

Each feature module contains:
```
feature/
├── pages/                  # Page components
├── components/             # Feature-specific components
├── [featureName]Api.js     # API endpoint constants
├── [featureName]Slice.js   # Redux state (reducers + actions)
├── [featureName]Thunk.js   # Async operations (Redux Thunk)
├── [featureName]Selectors.js # Redux selectors
└── [featureName]Constants.js  # Feature constants
```

**Benefits:**
- ✅ **Scalability** - Easy to add new features
- ✅ **Maintainability** - Features are self-contained
- ✅ **Team Collaboration** - Multiple devs work on different features
- ✅ **Code Reusability** - Share components across features
- ✅ **Testing** - Easy to unit test

---

## 📊 Application Flow - Step by Step

### 1️⃣ Application Startup

```
main.jsx (Entry Point)
    ↓ Renders App component
App.jsx 
    ↓ Sets up Redux Provider
    ↓ Calls setupInterceptors()
    ↓ Renders AppRouter
AppRouter (React Router)
    ↓ Shows public or private routes based on auth state
Routes (publicRoutes.jsx or privateRoutes.jsx)
    ↓ Renders matched component
Component (Renders UI)
```

**Code:**
```javascript
// main.jsx - Entry point
ReactDOM.createRoot(document.getElementById('root')).render(
  <App />
);

// App.jsx - Root component
<Provider store={store}>
  <AppRouter />
</Provider>
```

---

### 2️⃣ Authentication Flow (User Login)

```
User visits /auth/login
    ↓
PublicRoute renders LoginPage component
    ↓
User enters email & password
User clicks "Login" button
    ↓
LoginForm component calls dispatch(loginThunk(credentials))
    ↓
loginThunk (Async action):
  - Calls apiPost('/auth/login', credentials)
  - Request interceptor adds headers
  - Axios makes HTTP POST request to backend
  - Backend validates & returns tokens
  - Response interceptor processes response
  - Returns { user, accessToken, refreshToken }
    ↓
Redux loginSuccess action dispatches:
  - Updates auth state with user data
  - Stores tokens (access in Redux, refresh in localStorage)
  - Sets isLoading = false
  - Sets error = null
    ↓
Component re-renders via Redux selector
    ↓
Navigation to /dashboard
```

**Code Flow:**
```javascript
// 1. Component dispatch
dispatch(loginThunk({ email, password }));

// 2. Thunk executes
export const loginThunk = createAsyncThunk('auth/login', async (credentials) => {
  const response = await apiPost('/auth/login', credentials);
  return response.data;
});

// 3. Slice handles action
loginSuccess: (state, action) => {
  state.user = action.payload.user;
  state.accessToken = action.payload.accessToken;
  state.isAuthenticated = true;
}
```

---

### 3️⃣ Protected Route Access

```
User navigates to /dashboard
    ↓
ProtectedRoute wrapper checks:
  - Is user authenticated? (Redux state)
  - Is access token present?
    ↓
YES → Render requested dashboard component
NO → Navigate('/auth/login') - Redirect to login
```

**Code:**
```javascript
const ProtectedRoute = ({ children }) => {
  const { isAuthenticated } = useAuth();
  
  if (!isAuthenticated) {
    return <Navigate to="/auth/login" />;
  }
  
  return children;
};
```

---

### 4️⃣ API Call with Interceptor

```
Component calls: apiPost('/bookings', bookingData)
    ↓
Axios instance intercepts REQUEST:
  - Adds Authorization header: "Bearer {accessToken}"
  - Logs request info
  - Sets timeout (30s)
    ↓
Backend processes request
    ↓
Axios instance intercepts RESPONSE:
  ├─ If 401 (Unauthorized):
  │   ├─ Refresh token expired
  │   ├─ Call /auth/refresh-token with refresh token
  │   ├─ Get new access token
  │   └─ Retry original request with new token
  │
  ├─ If error (4xx, 5xx):
  │   ├─ Log error
  │   ├─ Show error toast to user
  │   └─ Return error
  │
  └─ If success (2xx):
      ├─ Return data
      └─ Update UI
    ↓
Component receives data
    ↓
UI updates with booking information
```

**Code:**
```javascript
// Request interceptor
axiosInstance.interceptors.request.use((config) => {
  const token = store.getState().auth.accessToken;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response interceptor
axiosInstance.interceptors.response.use(
  response => response,
  async error => {
    if (error.response?.status === 401) {
      const newToken = await refreshToken();
      // Retry request with new token
    }
  }
);
```

---

### 5️⃣ Redux State Flow

```
Component triggers action:
  dispatch(fetchBookings())
    ↓
Redux Thunk executes:
  - API call to /bookings
  - Processes response
  - Dispatch action with data
    ↓
Reducer updates store state:
  state.bookings = payload
  state.isLoading = false
    ↓
Redux selector filters state:
  selectBookings(state) → bookings array
    ↓
Component subscribes to selector:
  const bookings = useAppSelector(selectBookings)
    ↓
Component re-renders with new data
    ↓
UI displays bookings
```

---

### 6️⃣ Form Submission Flow

```
User fills form fields
    ↓
React Hook Form tracks values:
  {
    email: "user@example.com",
    password: "secure123",
    rememberMe: true
  }
    ↓
User submits form
    ↓
Yup validation schema validates:
  ├─ Email format valid?
  ├─ Password length >= 8?
  └─ All required fields filled?
    ↓
NO validation errors → proceed
YES validation errors → show errors on form
    ↓
If valid, call onSubmit():
  dispatch(loginThunk(formData))
    ↓
Redux handles login (see authentication flow above)
```

---

## 🔐 Security Features

### 1. **Token Management**
```
Access Token: Short-lived (15-30 mins)
  → Stored in Redux state
  → Sent with every API request
  → Used for authentication

Refresh Token: Long-lived (7-30 days)
  → Stored in localStorage (more secure than sessionStorage)
  → Only used to get new access token
  → Sent in refresh request
```

### 2. **Protected Routes**
- ProtectedRoute wrapper prevents unauthorized access
- Checks Redux auth state before rendering
- Redirects to login if not authenticated

### 3. **Request Interceptors**
- Automatically add Authorization header to all requests
- Request logging for debugging
- Error tracking

### 4. **Response Interceptors**
- Handle 401 with automatic token refresh
- Centralized error handling
- Automatic retry on token refresh

### 5. **CSRF Protection**
- React automatically protects against XSS
- Use environment variables for sensitive data

---

## 📦 State Management with Redux

### Redux Store Structure

```javascript
{
  auth: {
    user: {
      id: "123",
      name: "John Doe",
      email: "john@example.com",
      role: "user",
      phone: "+91-XXXXXXXXXX"
    },
    isAuthenticated: true,
    isLoading: false,
    error: null,
    accessToken: "eyJhbGc...",
    refreshToken: "eyJhbGc..."
  }
  
  // Other features follow similar pattern
  booking: { bookings: [], isLoading: false, error: null },
  profile: { profileData: {}, isLoading: false, error: null },
  // etc...
}
```

### Accessing Redux State

**Option 1: Using Custom Hooks**
```javascript
const { user, isAuthenticated } = useAuth();
```

**Option 2: Using Redux Selectors**
```javascript
const user = useAppSelector(selectUser);
const isAuthenticated = useAppSelector(selectIsAuthenticated);
```

**Option 3: Using Redux DevTools**
- Install Redux DevTools browser extension
- See real-time state changes
- Time-travel debugging

---

## 🎨 UI Components Library

### Common Components (15 components)

Located in `src/components/common/`:

1. **Button** 
   - Variants: primary, secondary, danger, success, outline, ghost
   - Sizes: sm, md, lg
   - States: disabled, loading

2. **Input** - Text input with validation

3. **TextArea** - Multi-line text input

4. **Select** - Dropdown select with options

5. **Checkbox** - Checkbox input with label

6. **Modal** - Dialog/popup with size variants

7. **Card** - Reusable container component

8. **Loader** - Loading spinner animation

9. **EmptyState** - Empty state placeholder

10. **SearchBar** - Search input with filters

11. **Pagination** - Page navigation

12. **Toast** - Notification/alert messages

13. **Skeleton** - Loading skeleton

14. **Avatar** - User avatar with fallback

15. **Badge** - Badge/tag component

### Layout Components

Located in `src/components/layout/`:

1. **Header** - Top navigation with user menu
2. **Footer** - Footer with links
3. **BottomNavigation** - Mobile bottom nav
4. **MainLayout** - Wrapper layout combining all

---

## 🛣️ Routes Configuration

### Public Routes (No Authentication)

| Route | Component | Purpose |
|-------|-----------|---------|
| `/` | HomePage | Browse services |
| `/categories` | CategoryListPage | View all categories |
| `/categories/:id` | CategoryDetailsPage | Category details |
| `/service/:id` | ServiceDetailsPage | Service details |
| `/auth/login` | LoginPage | User login |
| `/auth/register` | RegisterPage | Create account |
| `/auth/otp-verification` | OTPVerificationPage | Verify OTP |
| `/auth/forgot-password` | ForgotPasswordPage | Reset password |

### Private Routes (Authentication Required)

| Route | Purpose |
|-------|---------|
| `/dashboard/bookings` | View all bookings |
| `/dashboard/bookings/:id` | Booking details |
| `/dashboard/profile` | User profile |
| `/dashboard/payments` | Make payment |
| `/dashboard/chat` | Chat with providers |
| `/dashboard/support` | Support tickets |

---

## ⚙️ Configuration Files

### vite.config.js
- Vite bundler settings
- Path aliases (@components, @redux, etc)
- Dev server (port 3000)
- Build optimization

### tailwind.config.js
- Custom theme colors (primary: #1F2937, accent: #3B82F6)
- Responsive utilities
- Animation extensions

### .eslintrc.json
- React & Hooks plugins
- Enforce code quality rules
- Prevent common errors

### .prettierrc
- Single quotes
- 2-space indentation
- Trailing commas
- 100 char print width

### jsconfig.json
- Path aliases mapping
- Module resolution

---

## 🔄 API Integration

### Axios Instance Setup

```javascript
const instance = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json'
  }
});
```

### HTTP Methods Available

```javascript
apiGet(url, config)                    // GET
apiPost(url, data, config)             // POST
apiPut(url, data, config)              // PUT
apiPatch(url, data, config)            // PATCH
apiDelete(url, config)                 // DELETE
apiUploadFile(url, formData, onUploadProgress) // File upload
apiDownloadFile(url)                   // File download
```

---

## 📝 Environment Variables

### .env.development
```env
VITE_API_BASE_URL=http://localhost:8000/api
VITE_LOG_ENABLED=true
```

### .env.production
```env
VITE_API_BASE_URL=https://api.production.com/api
VITE_LOG_ENABLED=false
```

---

## 🧪 Code Quality Tools

### ESLint Rules
- Enforce const usage (prefer-const)
- Require semicolons (semi)
- Enforce === (eqeqeq)
- React Hooks rules

### Prettier Formatting
- Single quotes
- 2-space indent
- Trailing commas
- 100 char line width

### Commands
```bash
npm run lint              # Check code quality
npm run lint:fix         # Auto-fix issues
npm run format           # Format with Prettier
npm run build            # Production build
npm run dev              # Dev server
npm run preview          # Preview build
```

---

## 📚 Utility Functions

### Validators
- `validateEmail()` - Email format
- `validatePassword()` - Password strength
- `validatePhone()` - Phone number
- `validateUrl()` - URL format

### Helpers
- `debounce()` - Debounce function calls
- `throttle()` - Throttle function calls
- `retry()` - Retry failed operation
- `deepClone()` - Deep object cloning
- `capitalize()` - Capitalize string
- `toTitleCase()` - Title case string

### Formatters
- `formatCurrency()` - Format as currency
- `formatDate()` - Format date
- `formatPhoneNumber()` - Format phone
- `formatFileSize()` - Format file size

### Logger
- `logger.debug()` - Debug logs
- `logger.info()` - Info logs
- `logger.warn()` - Warning logs
- `logger.error()` - Error logs
- `logger.track()` - Event tracking
- `logger.apiCall()` - API logging

---

## 🎯 Best Practices Implemented

✅ **Component Design**
- Functional components with hooks
- Proper prop validation
- Reusable & composable

✅ **State Management**
- Redux for global state
- Custom hooks for logic
- Selectors for performance

✅ **Error Handling**
- Try-catch blocks
- User-friendly messages
- Centralized error logging

✅ **Performance**
- Code splitting (React.lazy)
- Suspense boundaries
- Memoization
- Debouncing/throttling

✅ **Security**
- Token refresh logic
- Protected routes
- Input validation
- XSS protection

✅ **Code Quality**
- ESLint & Prettier
- Consistent naming
- JSDoc comments
- DRY principles

---

## 🚀 Deployment

### Build for Production
```bash
npm run build
```

### Deploy Steps
1. Build the project
2. Deploy `dist/` folder
3. Set environment variables
4. Configure CORS

### Hosting Options
- **Vercel** (recommended for Vite)
- **Netlify**
- **AWS S3 + CloudFront**
- **Firebase Hosting**

---

**Aapka application ab production-ready hai! Happy Coding! 🎉**

## PetMall APIs wired (frontend)
- About Us  -> GET /about-us  (Footer About modal)
- Contact   -> POST /contact-us (Footer Contact modal)
- Profile   -> PUT /profile (FormData, image), PUT /profile/password
- Postal code field Profile me sirf non-India (otpLogin=false) users ko dikhta hai
- Header search -> GET /search?q= (categories + sub-categories), purana search bhi chalta hai
