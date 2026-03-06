document.addEventListener('DOMContentLoaded', () => {
    // --- AUTHENTICATION & ROUTING ---
    const loginView = document.getElementById('login-view');
    const appView = document.getElementById('app-view');
    const loginForm = document.getElementById('login-form');
    const loginError = document.getElementById('login-error');
    const logoutBtn = document.getElementById('logout-btn');

    const views = {
        'dashboard-view': document.getElementById('dashboard-view'),
        'products-view': document.getElementById('products-view'),
        'sales-view': document.getElementById('sales-view'),
        'credit-view': document.getElementById('credit-view'),
        'reports-view': document.getElementById('reports-view')
    };

    const navLinks = document.querySelectorAll('.nav-links a[data-target]');

    async function checkAuth() {
        try {
            const res = await fetch('/api/checkAuth');
            if (res.ok) {
                loginView.classList.remove('active');
                appView.classList.add('active');
                loadDashboard();
            } else {
                loginView.classList.add('active');
                appView.classList.remove('active');
            }
        } catch {
            loginView.classList.add('active');
            appView.classList.remove('active');
        }
    }

    checkAuth();

    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('username').value;
        const password = document.getElementById('password').value;

        const res = await fetch('/api/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });
        const data = await res.json();

        if (data.success) {
            loginView.classList.remove('active');
            appView.classList.add('active');
            loadDashboard();
        } else {
            loginError.textContent = data.error || 'Login failed';
        }
    });

    logoutBtn.addEventListener('click', async (e) => {
        e.preventDefault();
        await fetch('/api/logout', { method: 'POST' });
        loginView.classList.add('active');
        appView.classList.remove('active');
    });

    navLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const targetId = link.getAttribute('data-target');

            // Switch views
            Object.values(views).forEach(view => view.classList.remove('active'));
            views[targetId].classList.add('active');

            // Update nav active state
            navLinks.forEach(nav => nav.classList.remove('active'));
            link.classList.add('active');

            // Load specific data
            if (targetId === 'dashboard-view') loadDashboard();
            if (targetId === 'products-view') loadProducts();
            if (targetId === 'sales-view') loadSales();
            if (targetId === 'credit-view') loadCredit();
        });
    });

    // --- DASHBOARD ---
    async function loadDashboard() {
        const res = await fetch('/api/dashboard');
        const data = await res.json();

        document.getElementById('dash-sales').textContent = `Rs. ${data.sales.toFixed(2)}`;
        document.getElementById('dash-profit').textContent = `Rs. ${data.profit.toFixed(2)}`;
        document.getElementById('dash-credit').textContent = `Rs. ${data.credit.toFixed(2)}`;

        const tbody = document.querySelector('#low-stock-table tbody');
        tbody.innerHTML = '';
        data.lowStock.forEach(item => {
            tbody.innerHTML += `<tr><td>${item.name}</td><td style="color:var(--danger)">${item.stock_quantity}</td></tr>`;
        });
    }

    // --- PRODUCTS ---
    const addProductBtn = document.getElementById('add-product-btn');
    const searchProduct = document.getElementById('search-product');
    let productsList = [];

    async function loadProducts() {
        const res = await fetch('/api/products');
        productsList = await res.json();
        renderProducts(productsList);
        // Also update sales dropdown
        const saleProduct = document.getElementById('sale-product');
        saleProduct.innerHTML = '<option value="">Select Product...</option>';
        productsList.forEach(p => {
            saleProduct.innerHTML += `<option value="${p.id}">${p.name} (Rs. ${p.selling_price}) - Stock: ${p.stock_quantity}</option>`;
        });
    }

    function renderProducts(list) {
        const tbody = document.querySelector('#products-table tbody');
        tbody.innerHTML = '';
        list.forEach(p => {
            tbody.innerHTML += `
                <tr>
                    <td>${p.name}</td>
                    <td>Rs. ${p.cost_price}</td>
                    <td>Rs. ${p.selling_price}</td>
                    <td style="font-weight: 600; color: ${p.stock_quantity < 10 ? 'var(--danger)' : 'var(--success)'}">${p.stock_quantity}</td>
                    <td>
                        <button class="btn-danger" onclick="deleteProduct(${p.id})">Delete</button>
                    </td>
                </tr>
            `;
        });
    }

    searchProduct.addEventListener('input', (e) => {
        const term = e.target.value.toLowerCase();
        renderProducts(productsList.filter(p => p.name.toLowerCase().includes(term)));
    });

    addProductBtn.addEventListener('click', async () => {
        const name = prompt('Product Name:');
        if (!name) return;
        const cost_price = prompt('Cost Price:');
        const selling_price = prompt('Selling Price:');
        const stock_quantity = prompt('Initial Stock Quantity:');

        await fetch('/api/products', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                name,
                cost_price: parseFloat(cost_price || 0),
                selling_price: parseFloat(selling_price || 0),
                stock_quantity: parseInt(stock_quantity || 0)
            })
        });
        loadProducts();
    });

    window.deleteProduct = async (id) => {
        if (confirm('Are you sure you want to delete this product?')) {
            await fetch(`/api/products/${id}`, { method: 'DELETE' });
            loadProducts();
        }
    };

    // --- SALES ---
    const saleForm = document.getElementById('sale-form');

    saleForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const product_id = document.getElementById('sale-product').value;
        const quantity = document.getElementById('sale-qty').value;

        try {
            const res = await fetch('/api/sales', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ product_id, quantity: parseInt(quantity) })
            });
            const data = await res.json();
            if (data.error) {
                alert(data.error);
            } else {
                saleForm.reset();
                loadSales();
                loadProducts(); // Update dropdown stock
            }
        } catch (err) {
            alert('Error creating sale');
        }
    });

    async function loadSales() {
        const res = await fetch('/api/sales/daily');
        const sales = await res.json();

        const tbody = document.querySelector('#sales-table tbody');
        tbody.innerHTML = '';
        sales.forEach(s => {
            const date = new Date(s.date).toLocaleTimeString();
            tbody.innerHTML += `
                <tr>
                    <td>${date}</td>
                    <td>${s.product_name || 'Deleted Product'}</td>
                    <td>${s.quantity}</td>
                    <td>Rs. ${s.total_price}</td>
                    <td style="color:var(--success)">Rs. ${s.profit}</td>
                </tr>
            `;
        });
    }

    // --- CREDIT CUSTOMERS ---
    const addCustomerBtn = document.getElementById('add-customer-btn');

    async function loadCredit() {
        const res = await fetch('/api/customers');
        const customers = await res.json();

        const tbody = document.querySelector('#credit-table tbody');
        tbody.innerHTML = '';
        customers.forEach(c => {
            const items = c.items ? c.items : '-';
            tbody.innerHTML += `
                <tr>
                    <td>${c.name}</td>
                    <td>${c.phone || '-'}</td>
                    <td style="font-weight:bold; color:var(--danger)">Rs. ${c.total_credit}</td>
                    <td style="font-size: 0.875rem; color: var(--text-muted); max-width: 250px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${items.replace(/"/g, '&quot;')}">${items}</td>
                    <td>
                        <button class="btn-success" onclick="addCreditTransaction(${c.id}, 'payment')">Receive Payment</button>
                        <button class="btn-danger" onclick="addCreditTransaction(${c.id}, 'credit')">Add Credit</button>
                        <button class="btn-danger" style="background:#6B7280; margin-left:0.5rem;" onclick="clearCredit(${c.id})">Clear</button>
                    </td>
                </tr>
            `;
        });
    }

    addCustomerBtn.addEventListener('click', async () => {
        const name = prompt('Customer Name:');
        if (!name) return;
        const phone = prompt('Phone (Optional):');

        await fetch('/api/customers', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, phone })
        });
        loadCredit();
    });

    window.clearCredit = async (id) => {
        if (confirm('Are you sure you want to clear all credit and items for this customer?')) {
            await fetch(`/api/customers/${id}/clear`, { method: 'DELETE' });
            loadCredit();
        }
    };

    // --- TRANSACTION MODAL LOGIC ---
    const transModal = document.getElementById('transaction-modal');
    const transForm = document.getElementById('transaction-form');
    const closeModalBtn = document.getElementById('close-modal-btn');
    const transProduct = document.getElementById('trans-product');
    const transQty = document.getElementById('trans-qty');
    const transAmount = document.getElementById('trans-amount');
    const productSelectGroup = document.getElementById('product-select-group');
    const modalTitle = document.getElementById('modal-title');

    window.addCreditTransaction = (id, type) => {
        document.getElementById('trans-customer-id').value = id;
        document.getElementById('trans-type').value = type;
        document.getElementById('trans-desc').value = '';
        transAmount.value = '';
        transQty.value = '';

        if (type === 'credit') {
            modalTitle.textContent = 'Add Credit (Select Product)';
            productSelectGroup.style.display = 'flex';
            transAmount.placeholder = 'Or enter custom amount (Rs.)';

            // Populate products
            transProduct.innerHTML = '<option value="">Select Product...</option>';
            productsList.forEach(p => {
                transProduct.innerHTML += `<option value="${p.id}" data-price="${p.selling_price}">${p.name} (Rs. ${p.selling_price}) - Stock: ${p.stock_quantity}</option>`;
            });
        } else {
            modalTitle.textContent = 'Receive Payment';
            productSelectGroup.style.display = 'none';
            transAmount.placeholder = 'Payment Amount (Rs.)';
            transAmount.required = true;
        }

        transModal.style.display = 'flex';
    };

    closeModalBtn.addEventListener('click', () => {
        transModal.style.display = 'none';
    });

    // Auto calculate amount if product & qty selected
    transProduct.addEventListener('change', calcAmount);
    transQty.addEventListener('input', calcAmount);

    function calcAmount() {
        if (document.getElementById('trans-type').value !== 'credit') return;
        const selected = transProduct.options[transProduct.selectedIndex];
        if (selected && selected.value && transQty.value) {
            const price = parseFloat(selected.getAttribute('data-price'));
            const qty = parseInt(transQty.value);
            transAmount.value = (price * qty).toFixed(2);
        }
    }

    transForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const id = document.getElementById('trans-customer-id').value;
        const type = document.getElementById('trans-type').value;
        const amount = document.getElementById('trans-amount').value;
        const desc = document.getElementById('trans-desc').value;

        let finalDesc = desc;
        let productId, quantity;

        if (type === 'credit' && transProduct.value && transQty.value) {
            const selected = transProduct.options[transProduct.selectedIndex];
            const pName = selected.text.split(' (')[0];
            finalDesc = `${transQty.value}x ${pName} - ${desc}`;
            productId = transProduct.value;
            quantity = transQty.value;
        }

        if (!amount || isNaN(amount)) return alert('Invalid amount');

        try {
            await fetch(`/api/customers/${id}/transaction`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    amount: parseFloat(amount),
                    type,
                    description: finalDesc,
                    product_id: productId,
                    quantity: quantity ? parseInt(quantity) : undefined
                })
            });
            transModal.style.display = 'none';
            loadCredit();
            loadProducts(); // Refresh products in case stock decreased
        } catch (err) {
            alert('Error saving transaction');
        }
    });

    // --- EXPORT ---
    const exportBtn = document.getElementById('export-btn');
    exportBtn.addEventListener('click', async () => {
        // Simple manual CSV export
        try {
            const [salesRes, customersRes] = await Promise.all([
                fetch('/api/sales/daily'),
                fetch('/api/customers')
            ]);
            const sales = await salesRes.json();
            const customers = await customersRes.json();

            let csv = "--- DAILY SALES ---\nDate,Product,Quantity,Total Price,Profit\n";
            sales.forEach(s => {
                csv += `${s.date},"${s.product_name || 'Unknown'}",${s.quantity},${s.total_price},${s.profit}\n`;
            });

            csv += "\n--- CREDIT CUSTOMERS ---\nName,Phone,Total Credit\n";
            customers.forEach(c => {
                csv += `"${c.name}","${c.phone || ''}",${c.total_credit}\n`;
            });

            const blob = new Blob([csv], { type: 'text/csv' });
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.setAttribute('hidden', '');
            a.setAttribute('href', url);
            a.setAttribute('download', 'shop_report.csv');
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
        } catch (err) {
            alert('Export failed');
        }
    });

});
