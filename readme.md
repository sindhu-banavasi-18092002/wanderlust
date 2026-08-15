**Travel Listing Application**:

## **PROJECT OVERVIEW**
This is a full-stack travel listing platform (similar to Airbnb) that allows users to create, view, edit, and review property listings with image uploads and user authentication.

---

## **ARCHITECTURE**

### **Tech Stack**
- **Backend:** Node.js + Express.js
- **Database:** MongoDB (with Mongoose ODM)
- **Frontend:** EJS templating engine with HTML/CSS
- **Authentication:** Passport.js (Local Strategy)
- **Image Storage:** Cloudinary (cloud-based)
- **File Upload:** Multer
- **Session Management:** Express-session + MongoDB Store
- **Validation:** Joi

### **Project Structure - MVC Pattern**

```
├── app.js                 # Main application entry point
├── middleware.js          # Authentication & validation middleware
├── schema.js             # Joi validation schemas
├── cloudConfig.js        # Cloudinary configuration
│
├── models/               # Database schemas
│   ├── listing.js       # Listing model (properties)
│   ├── review.js        # Review model (ratings & comments)
│   └── user.js          # User model (authentication)
│
├── controllers/          # Business logic
│   ├── listings.js      # Listing operations
│   ├── reviews.js       # Review operations
│   └── users.js         # User operations
│
├── routes/              # API endpoints
│   ├── listing.js       # Listing routes (CRUD)
│   ├── review.js        # Review routes
│   └── user.js          # Auth routes (signup/login)
│
├── views/               # EJS templates
│   ├── layouts/boilerplate.ejs   # Master template
│   ├── includes/                  # Navbar, footer, flash messages
│   ├── listings/                  # Index, show, new, edit pages
│   └── users/                     # Login, signup pages
│
├── public/              # Static assets
│   ├── css/            # Stylesheets
│   └── js/             # Client-side scripts
│
└── utils/              # Helper utilities
    ├── ExpressError.js  # Custom error class
    └── wrapAsync.js     # Async/await error wrapper
```

---

## **WORKFLOW**

### **1. User Authentication Flow**
- User registers/logs in via `/auth/signup` or `/auth/login`
- Passport.js handles local authentication
- Sessions stored in MongoDB with 7-day expiry
- Flash messages for success/error feedback

### **2. Listing Management**
- **Browse:** Users view all listings on homepage (`/listings`)
- **Create:** Logged-in users create new listings with:
  - Title, description, location, country, price
  - Image upload to Cloudinary
- **View:** Click listing to see details
- **Edit:** Listing owner can modify listing (`/listings/:id/edit`)
- **Delete:** Listing owner can remove listing

### **3. Review System**
- Users leave ratings (1-5 stars) and comments on listings
- Reviews linked to both listings and users
- When a listing is deleted, all associated reviews are auto-deleted

### **4. Middleware & Validation**
- `isLoggedIn` - Ensures user is authenticated
- `isOwner` - Verifies user owns the listing/review
- `validateListing` - Server-side Joi validation
- Flash messages for user feedback

---

## **START COMMANDS**

### **Prerequisites**
1. Node.js v24.13.1
2. MongoDB Atlas account (cloud database)
3. Cloudinary account (image storage)
4. Environment variables setup

### **Setup Instructions**

1. **Install Dependencies**
   ```bash
   npm install
   ```

2. **Create `.env` file** in root directory with:
   ```
   NODE_ENV=development
   ATLASDB_URL=<your_mongodb_atlas_connection_string>
   SECRET=<your_session_secret>
   CLOUD_NAME=<your_cloudinary_cloud_name>
   CLOUD_API_KEY=<your_cloudinary_api_key>
   CLOUD_API_SECRET=<your_cloudinary_api_secret>
   ```

3. **Start the Server**
   ```bash
   node app.js
   ```
   Or for development with auto-reload:
   ```bash
   npm install -g nodemon
   nodemon app.js
   ```

4. **Access Application**
   - Open browser: `http://localhost:3000` (adjust port if needed)

### **Available Routes**
- `GET /listings` - View all listings
- `GET /listings/new` - Create new listing (authenticated)
- `POST /listings` - Submit new listing
- `GET /listings/:id` - View listing details
- `PUT /listings/:id` - Update listing (owner only)
- `DELETE /listings/:id` - Delete listing (owner only)
- `POST /listings/:id/reviews` - Add review
- `DELETE /listings/:id/reviews/:reviewId` - Delete review
- `GET /auth/signup` - User registration
- `GET /auth/login` - User login
- `GET /auth/logout` - User logout

---

You can add this content to your `README.md` file to document your project comprehensively!.