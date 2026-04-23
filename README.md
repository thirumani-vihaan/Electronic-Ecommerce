```markdown
# Zenith: High-Fidelity Electronics Marketplace

Zenith is a premium e-commerce platform designed for the luxury electronics sector. It features a high-contrast "Obsidian" aesthetic and leverages a sophisticated cloud-based architecture to manage a diverse inventory of high-value assets.

---

## Technical Architecture

The platform utilizes a decoupled architecture, separating identity management, relational data persistence, and frontend state.

### System Infrastructure



```mermaid
graph TD
    A[React Frontend] -->|OAuth 2.0| B[Firebase Auth]
    B -->|Identity Token| A
    A -->|PostgreSQL Queries| C[Supabase DB]
    C -->|JSONB Payload| A
    A -->|Static Assets| D[Product CDN]
```

### Transactional Flow

```mermaid
sequenceDiagram
    participant U as User
    participant F as Firebase
    participant R as React (Vite)
    participant S as Supabase

    U->>F: Social Authentication
    F-->>R: User Profile Data
    R->>S: Query Product Catalog
    S-->>R: Return 100+ Unique Units
    U->>R: Initiate High-Value Transaction
    R->>S: Update Inventory (isSold: true)
    S-->>R: Transaction Committed
    R-->>U: Success Notification
```

---

## Visual Interface

### Product Catalog
### Item Specifications
---

## Key Technical Features

### 1. Advanced Data Modeling
* **Scalable Inventory:** Populated via custom SQL injection scripts, featuring over 100 unique product models.
* **Pricing Logic:** Established price range from 500 to 80,000 to demonstrate currency handling and sorting algorithms.
* **Schema Flexibility:** Utilizes PostgreSQL JSONB columns to store heterogeneous technical specifications without requiring migrations for different product categories.

### 2. Enterprise Authentication
* Implementation of **Firebase Google Auth** for secure, token-based user sessions.
* Automatic synchronization between Firebase Identity and Supabase User Profiles.

### 3. Optimized User Experience
* **Performance:** Built on Vite for near-instantaneous hot module replacement and optimized production builds.
* **Branding:** A custom "Zenith" design language focused on minimalism and premium visual feedback.

---

## Tech Stack

* **Frontend:** React 18, Vite, Tailwind CSS.
* **Database:** Supabase (PostgreSQL).
* **Identity:** Firebase Auth.
* **Media:** Unsplash Professional Photography CDN.

---

## Implementation Details

### Setup Instructions

1.  **Clone the Repository**
    ```bash
    git clone [https://github.com/thirumani-vihaan/Electronic-Ecommerce.git](https://github.com/thirumani-vihaan/Electronic-Ecommerce.git)
    cd client
    ```

2.  **Environment Configuration**
    Create a `.env` file in the root directory:
    ```text
    VITE_SUPABASE_URL=your_project_url
    VITE_SUPABASE_ANON_KEY=your_anon_key
    VITE_FIREBASE_API_KEY=your_api_key
    VITE_FIREBASE_AUTH_DOMAIN=your_auth_domain
    VITE_FIREBASE_PROJECT_ID=your_project_id
    VITE_FIREBASE_STORAGE_BUCKET=your_storage_bucket
    VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
    VITE_FIREBASE_APP_ID=your_app_id
    ```

3.  **Deployment**
    ```bash
    npm install
    npm run dev
    ```

---
