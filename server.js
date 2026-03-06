const express = require('express');
const bodyParser = require('body-parser');
const cookieParser = require('cookie-parser');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const path = require('path');
const db = require('./database');

const app = express();
const PORT = 3000;
const SECRET_KEY = 'your_secret_key_here'; // In production, use environment variable

// Middleware
app.use(bodyParser.json());
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

// Authentication Middleware
const authenticate = (req, res, next) => {
    const token = req.cookies.token;
    if (!token) return res.status(401).json({ error: 'Unauthorized' });
    try {
        const decoded = jwt.verify(token, SECRET_KEY);
        req.user = decoded;
        next();
    } catch (err) {
        res.status(401).json({ error: 'Invalid token' });
    }
};

// --- AUTH API ---
app.post('/api/login', (req, res) => {
    const { username, password } = req.body;
    db.get(`SELECT * FROM users WHERE username = ?`, [username], (err, user) => {
        if (err || !user) return res.status(401).json({ error: 'Invalid credentials' });
        if (bcrypt.compareSync(password, user.password)) {
            const token = jwt.sign({ id: user.id, username: user.username }, SECRET_KEY, { expiresIn: '24h' });
            res.cookie('token', token, { httpOnly: true }).json({ success: true });
        } else {
            res.status(401).json({ error: 'Invalid credentials' });
        }
    });
});
app.post('/api/logout', (req, res) => {
    res.clearCookie('token').json({ success: true });
});

app.get('/api/checkAuth', authenticate, (req, res) => {
    res.json({ loggedIn: true, user: req.user });
});

// --- DASHBOARD API ---
app.get('/api/dashboard', authenticate, (req, res) => {
    const today = new Date().toISOString().split('T')[0] + '%';

    db.get(`SELECT SUM(total_price) as sales, SUM(profit) as profit FROM sales WHERE date LIKE ?`, [today], (err, salesRow) => {
        if (err) return res.status(500).json({ error: err.message });
        db.get(`SELECT SUM(total_credit) as credit FROM customers`, [], (err, creditRow) => {
            if (err) return res.status(500).json({ error: err.message });
            db.all(`SELECT * FROM products WHERE stock_quantity < 10`, [], (err, lowStock) => {
                if (err) return res.status(500).json({ error: err.message });
                res.json({
                    sales: salesRow.sales || 0,
                    profit: salesRow.profit || 0,
                    credit: creditRow.credit || 0,
                    lowStock: lowStock || []
                });
            });
        });
    });
});

// --- PRODUCTS API ---
app.get('/api/products', authenticate, (req, res) => {
    db.all(`SELECT * FROM products`, [], (err, rows) => res.json(rows || []));
});
app.post('/api/products', authenticate, (req, res) => {
    const { name, cost_price, selling_price, stock_quantity } = req.body;
    db.run(`INSERT INTO products (name, cost_price, selling_price, stock_quantity) VALUES (?, ?, ?, ?)`,
        [name, cost_price, selling_price, stock_quantity], function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ id: this.lastID });
        });
});
app.put('/api/products/:id', authenticate, (req, res) => {
    const { name, cost_price, selling_price, stock_quantity } = req.body;
    db.run(`UPDATE products SET name = ?, cost_price = ?, selling_price = ?, stock_quantity = ? WHERE id = ?`,
        [name, cost_price, selling_price, stock_quantity, req.params.id], function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true });
        });
});
app.delete('/api/products/:id', authenticate, (req, res) => {
    db.run(`DELETE FROM products WHERE id = ?`, [req.params.id], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true });
    });
});

// --- SALES API ---
app.post('/api/sales', authenticate, (req, res) => {
    const { product_id, quantity } = req.body;
    db.get(`SELECT * FROM products WHERE id = ?`, [product_id], (err, product) => {
        if (err || !product) return res.status(404).json({ error: 'Product not found' });
        if (product.stock_quantity < quantity) return res.status(400).json({ error: 'Insufficient stock' });

        const total_price = product.selling_price * quantity;
        const profit = (product.selling_price - product.cost_price) * quantity;

        db.serialize(() => {
            db.run(`UPDATE products SET stock_quantity = stock_quantity - ? WHERE id = ?`, [quantity, product_id]);
            db.run(`INSERT INTO sales (product_id, quantity, total_price, profit) VALUES (?, ?, ?, ?)`,
                [product_id, quantity, total_price, profit], function (err) {
                    if (err) return res.status(500).json({ error: err.message });
                    res.json({ success: true, id: this.lastID });
                });
        });
    });
});
app.get('/api/sales/daily', authenticate, (req, res) => {
    const today = new Date().toISOString().split('T')[0] + '%';
    db.all(`SELECT sales.*, products.name as product_name FROM sales LEFT JOIN products ON sales.product_id = products.id WHERE sales.date LIKE ? ORDER BY sales.date DESC`, [today], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows || []);
    });
});

// --- CUSTOMERS (CREDIT) API ---
app.get('/api/customers', authenticate, (req, res) => {
    db.all(`
        SELECT c.*, 
            (SELECT GROUP_CONCAT(description, ' | ') 
             FROM credit_transactions ct 
             WHERE ct.customer_id = c.id AND ct.type = 'credit' AND ct.description != '') as items 
        FROM customers c
    `, [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows || []);
    });
});
app.post('/api/customers', authenticate, (req, res) => {
    const { name, phone } = req.body;
    db.run(`INSERT INTO customers (name, phone) VALUES (?, ?)`, [name, phone], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ id: this.lastID });
    });
});
app.post('/api/customers/:id/transaction', authenticate, (req, res) => {
    const { amount, type, description, product_id, quantity } = req.body;
    // type is 'credit' or 'payment'
    const change = type === 'credit' ? parseFloat(amount) : -parseFloat(amount);
    db.serialize(() => {
        // Automatically deduct stock if product_id is provided
        if (product_id && quantity) {
            db.run(`UPDATE products SET stock_quantity = stock_quantity - ? WHERE id = ?`, [quantity, product_id]);
        }
        db.run(`UPDATE customers SET total_credit = total_credit + ? WHERE id = ?`, [change, req.params.id]);
        db.run(`INSERT INTO credit_transactions (customer_id, amount, type, description) VALUES (?, ?, ?, ?)`,
            [req.params.id, amount, type, description], function (err) {
                if (err) return res.status(500).json({ error: err.message });
                res.json({ success: true });
            });
    });
});
app.delete('/api/customers/:id/clear', authenticate, (req, res) => {
    db.serialize(() => {
        db.run(`UPDATE customers SET total_credit = 0 WHERE id = ?`, [req.params.id]);
        db.run(`DELETE FROM credit_transactions WHERE customer_id = ?`, [req.params.id], function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true });
        });
    });
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
