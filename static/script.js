/* ================= CONFIG ================= */
const API_URL = 'http://localhost:5000/api';

/* ================= PAGE CONTROL ================= */
function showPage(id) {
    document.querySelectorAll('.container').forEach(el => {
        el.classList.remove('active');
    });
    const target = document.getElementById(id);
    if (target) target.classList.add('active');
}

function showLanding() {
    showPage('landingPage');
}

function showLogin() {
    showPage('loginPage');
}

function showRegister() {
    showPage('registerPage');
}

/* ================= NAVBAR ================= */
function updateNavbarUser() {
    const user = JSON.parse(localStorage.getItem('user'));

    const loginBtn = document.getElementById('loginBtn');
    const registerBtn = document.getElementById('registerBtn');
    const userMenu = document.getElementById('navbarUserMenu');
    const userName = document.getElementById('navbarUserName');

    if (!loginBtn || !registerBtn || !userMenu || !userName) return;

    if (user && user.name) {
        loginBtn.style.display = 'none';
        registerBtn.style.display = 'none';
        userName.textContent = user.name;
        userMenu.style.display = 'flex';
    } else {
        loginBtn.style.display = 'inline-block';
        registerBtn.style.display = 'inline-block';
        userMenu.style.display = 'none';
    }
}

/* ================= MESSAGE ================= */
function showMessage(elementId, message, type = 'info') {
    const el = document.getElementById(elementId);
    if (!el) return;

    const cls =
        type === 'success' ? 'alert-success' :
        type === 'error' ? 'alert-error' :
        'alert-info';

    el.innerHTML = `<div class="alert ${cls}">${message}</div>`;
    setTimeout(() => el.innerHTML = '', 4000);
}

/* ================= LOGIN ================= */
async function handleLogin(event) {
    event.preventDefault();

    const email = document.getElementById('loginEmail').value;
    const password = document.getElementById('loginPassword').value;

    try {
        const res = await fetch(`${API_URL}/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ email, password })
        });

        const data = await res.json();

        if (res.ok) {
            // เก็บข้อมูลผู้ใช้
            localStorage.setItem('user', JSON.stringify(data.user));
            updateNavbarUser();

            // 🔐 redirect ตาม role
            if (data.user.role === 'admin') {
                window.location.href = '/admin';
            } else {
                window.location.href = '/book';
            }

        } else {
            showMessage(
                'loginMessage',
                data.error || 'เข้าสู่ระบบไม่สำเร็จ',
                'error'
            );
        }

    } catch (err) {
        showMessage('loginMessage', 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้', 'error');
        console.error(err);
    }
}


/* ================= REGISTER ================= */
async function handleRegister(event) {
    event.preventDefault();

    const name = document.getElementById('registerName').value;
    const email = document.getElementById('registerEmail').value;
    const password = document.getElementById('registerPassword').value;
    const confirm = document.getElementById('registerPasswordConfirm').value;

    if (password !== confirm) {
        showMessage('registerMessage', 'รหัสผ่านไม่ตรงกัน', 'error');
        return;
    }

    try {
        const res = await fetch(`${API_URL}/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, email, password })
        });

        const data = await res.json();

        if (res.ok) {
            showMessage('registerMessage', 'สมัครสมาชิกสำเร็จ', 'success');
            setTimeout(showLogin, 1500);
        } else {
            showMessage('registerMessage', data.error || 'สมัครไม่สำเร็จ', 'error');
        }
    } catch {
        showMessage('registerMessage', 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้', 'error');
    }
}

async function loadBooksGrid() {
    try {
        const res = await fetch(`${API_URL}/books`, {
            credentials: 'include'
        });
        const books = await res.json();

        const grid = document.getElementById('booksGrid');
        if (!grid) return;

        grid.innerHTML = '';

        books.forEach(book => {
            const isAvailable = book.available > 0;

            grid.innerHTML += `
        <div class="book-card ${isAvailable ? '' : 'borrowed'}">
            <div class="book-icon">
                <i class="fas fa-book" style="color:${isAvailable ? '#16a34a' : '#dc2626'}"></i>
            </div>
            <div class="book-title">${book.title}</div>
            <div class="book-status" style="color:${isAvailable ? '#15803d' : '#b91c1c'}">
                ${isAvailable ? 'พร้อมใช้งาน' : 'ถูกยืม'}
            </div>
        </div>
    `;
        });

    } catch (err) {
        console.error(err);
    }
}


/* ================= LOGOUT ================= */
async function logout() {
    try {
        const res = await fetch(`${API_URL}/logout`, {
            method: 'POST',
            credentials: 'include'
        });

        const data = await res.json();

        // แสดงข้อความจาก backend
        alert(data.message || 'ออกจากระบบสำเร็จ');

        localStorage.removeItem('user');

        // กลับหน้าหลัก
        window.location.href = '/';

    } catch (err) {
        alert('ไม่สามารถออกจากระบบได้');
        console.error(err);
    }
}


async function goToBookPage() {
    const res = await fetch(`${API_URL}/check-auth`, {
        credentials: 'include'
    });
    const data = await res.json();

    if (data.authenticated) {
        window.location.href = '/book';
    } else {
        alert('กรุณาเข้าสู่ระบบก่อน');
        showLogin();
    }
}

/* ================= BORROWS ================= */
async function loadBorrowsTable() {
    const user = JSON.parse(localStorage.getItem('user'));
    if (!user) return;

    try {
        const res = await fetch(`${API_URL}/borrows`, {
            credentials: 'include'
        });

        const data = await res.json();
        const tbody = document.querySelector('#borrowsTable tbody');
        if (!tbody) return;

        tbody.innerHTML = '';

        data.forEach(b => {
            tbody.innerHTML += `
                <tr>
                    <td>${b.book_title}</td>
                    <td>${b.member_name}</td>
                    <td>${b.borrow_date || '-'}</td>
                    <td>${b.due_date || '-'}</td>
                    <td>${b.return_date || '-'}</td>
                    <td>${b.status}</td>
                    <td>${b.fine || 0}</td>
                </tr>
            `;
        });
    } catch (err) {
        console.error(err);
    }
}

/* ================= INIT ================= */
document.addEventListener('DOMContentLoaded', () => {
    updateNavbarUser();
    loadBorrowsTable();
    loadBooksGrid();
});
