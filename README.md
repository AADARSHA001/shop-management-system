# Village Shop Management System

A simple, mobile-friendly shop management system built using Node.js, Express, SQLite, and vanilla web technologies (HTML/CSS/JS).

## Project Structure
- `server.js`: Express server and main application entry point.
- `database.js`: SQLite database schema configuration and connection wrapper.
- `public/`: Contains the frontend assets (HTML, CSS, JS).

## Prerequisites
Ensure you have the following installed to run this project:
- Node.js (v14 or higher)
- npm (Node Package Manager)

## Setup Instructions

1. **Navigate to the Project Directory:**
   Open a terminal and navigate to the folder `c:\Users\Asus Rog\Desktop\Pr\shop-management`.

2. **Install Dependencies:**
   Since this is a fresh project, you need to install the dependencies defined in `package.json`.
   Run the following command:
   ```bash
   npm install
   ```
   *(Note: This covers `express`, `sqlite3`, `bcrypt`, `jsonwebtoken`, and `cookie-parser`).*

3. **Start the Application:**
   Once dependencies are installed, you can start the application backend:
   ```bash
   npm start
   ```

4. **Access the Application:**
   Open your target web browser and navigate to:
   ```
   http://localhost:3000
   ```

## Application Features Overview

### Authentication
- Uses simple JWT/Cookie based authentication.
- **Default login details:**
  - **Username:** `admin`
  - **Password:** `admin123`

### Dashboard
Provides a quick glance at today's total sales, profit, and outstanding credit. Also lists any products currently running low on stock (stock less than 10 units) in red.

### Managing Inventory
You can add, search, and manage products. Adding a product requires defining the cost price and selling price. The system automatically tracks stock limits ensuring you cannot sell what you do not have. 

### Processing Sales
Easily enter point-of-sale activities directly via the frontend. Stock totals and individual product margins calculate dynamically.

### Monitoring Credit
Easily view any credit or open tabs owed by customers, receive payments, or extend additional lines of credit. 

### Reports & Export
Export standard transaction data formatted neatly directly to a `.csv` format file instantly via your browser. 
