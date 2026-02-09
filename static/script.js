/* ================= CONFIG ================= */
const API_URL = '/api'

/* ================= PAGE CONTROL ================= */
function showPage(id) {
    const containers = document.querySelectorAll('.container');
    if (containers.length === 0) return;

    containers.forEach(el => el.classList.remove('active'));
    const target = document.getElementById(id);
    if (target) target.classList.add('active');
}

let BOOKS_CACHE = [];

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
    localStorage.setItem('user', JSON.stringify(data.user));
    updateNavbarUser();

    // 🔥 เช็คสิทธิ์จาก backend จริง ๆ
    const authRes = await fetch(`${API_URL}/check-auth`, {
        credentials: 'include'
    });
    const auth = await authRes.json();

    if (auth.role === 'admin') {
        window.location.href = '/admin';
    } else {
        window.location.href = '/book';
    }
}else {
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
function handleBookClick(bookId) {
    const book = BOOKS_CACHE.find(b => b.id === bookId);
    if (!book) {
        alert('ไม่พบข้อมูลหนังสือ');
        return;
    }
    openBookModal(book);
}
let CURRENT_BOOK = null;

function openBookModal(book) {
    CURRENT_BOOK = book; // ⭐⭐ สำคัญมาก

    document.getElementById('modalCover').src =
        book.cover_image || '/static/no-book.png';

    document.getElementById('modalTitle').innerText = book.title;
    document.getElementById('modalAuthor').innerText =
        `ผู้แต่ง: ${book.author || '-'}`;
    document.getElementById('modalISBN').innerText =
        `รหัสหนังสือ: ${book.isbn || '-'}`;

    const statusEl = document.getElementById('modalStatus');
    const borrowBtn = document.getElementById('borrowBtn');

    if (book.available > 0) {
        statusEl.innerHTML = '🟢 พร้อมใช้งาน';
        statusEl.className = 'status green';
        borrowBtn.disabled = false;
        borrowBtn.innerText = '📥 ยืมหนังสือ';
    } else {
        statusEl.innerHTML = '🔴 ถูกยืม';
        statusEl.className = 'status red';
        borrowBtn.disabled = true;
        borrowBtn.innerText = '🚫 ไม่สามารถยืมได้';
    }

    document.getElementById('bookModal').style.display = 'flex';
}
function closeBookModal() {
    const modal = document.getElementById('bookModal');
    if (modal) {
        modal.style.display = 'none';
    }
    CURRENT_BOOK = null; // reset หนังสือที่เลือก
}

function goToBorrowHistory() {
    window.location.href = '/borrow-history';
}
async function loadBorrowHistory() {
    const tbody = document.getElementById('historyTable');
    if (!tbody) return;

    try {
        const res = await fetch('/api/borrows', {
            credentials: 'include'
        });

        if (!res.ok) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="7" style="text-align:center;color:red;">
                        กรุณาเข้าสู่ระบบก่อน
                    </td>
                </tr>
            `;
            return;
        }

        const data = await res.json();

        if (!data || data.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="7" style="text-align:center;color:#888;">
                        ยังไม่มีประวัติการยืม
                    </td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = '';

        data.forEach(b => {
            // 🔹 แปลงสถานะเป็นภาษาไทย
            let statusThai = 'ไม่ทราบสถานะ';
            if (b.status === 'borrowed') statusThai = '📕 กำลังยืม';
            if (b.status === 'returned') statusThai = '📗 คืนแล้ว';

            // 🔹 ปุ่มคืน (เฉพาะที่ยังยืม)
            const returnBtn = b.status === 'borrowed'
                ? `<button class="btn btn-primary btn-sm"
                        onclick="returnBookUser(${b.id})">
                        คืนหนังสือ
                   </button>`
                : '-';

            tbody.innerHTML += `
                <tr>
                    <td>${b.book_title}</td>
                    <td>${formatDateThai(b.borrow_date)}</td>
                    <td>${formatDateThai(b.due_date)}</td>
                    <td>${formatDateThai(b.return_date)}</td>
                    <td>${statusThai}</td>
                    <td>${b.fine ?? 0} บาท</td>
                    <td>${returnBtn}</td>
                </tr>
            `;
        });

    } catch (err) {
        console.error(err);
        tbody.innerHTML = `
            <tr>
                <td colspan="7" style="text-align:center;color:red;">
                    โหลดข้อมูลไม่สำเร็จ
                </td>
            </tr>
        `;
    }
}


async function borrowBook() {
    const user = JSON.parse(localStorage.getItem('user'));
    if (!user) {
        alert('กรุณาเข้าสู่ระบบก่อนยืมหนังสือ');
        showLogin();
        return;
    }

    if (!CURRENT_BOOK) {
        alert('ไม่พบข้อมูลหนังสือ');
        return;
    }

    try {
        const res = await fetch(`${API_URL}/borrows`, {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                book_id: CURRENT_BOOK.id
            })
        });

        const data = await res.json();

        if (res.ok) {
            alert('📚 ยืมหนังสือสำเร็จ');
            closeBookModal();
            loadBooksGrid();
            loadMyBorrowsTable(); // รีเฟรชตารางที่ยืม
        } else {
            alert(data.error || 'ไม่สามารถยืมหนังสือได้');
        }

    } catch (err) {
        console.error(err);
        alert('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้');
    }
}


async function loadBooksGrid() {
    try {
        const res = await fetch('/api/books', { credentials: 'include' });
        const books = await res.json();
        BOOKS_CACHE = books;
        const grid = document.getElementById('booksGrid');
        if (!grid) return;

        grid.innerHTML = '';

        books.forEach(book => {
    const isAvailable = book.available > 0;
    const cover = book.cover_image || '/static/no-book.png';

    grid.innerHTML += `
<div class="book-card ${isAvailable ? '' : 'borrowed'}"
     onclick="handleBookClick(${book.id})">

            <div class="book-cover">
                <img src="${cover}">
            </div>

            <div class="book-title">${book.title}</div>

            <div class="book-status ${isAvailable ? 'green' : 'red'}">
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
    loadMyBorrowsTable();

    const bookModal = document.getElementById('bookModal');
    if (bookModal) {
        bookModal.addEventListener('click', (e) => {
            if (e.target.id === 'bookModal') {
                closeBookModal();
            }
        });
    }

});

async function loadMyBorrowsTable() {
    const user = JSON.parse(localStorage.getItem('user'));
    if (!user) return;

    try {
        const res = await fetch(`${API_URL}/borrows`, {
            credentials: 'include'
        });

        const data = await res.json();
        const tbody = document.getElementById('myBorrowsTable');
        if (!tbody) return;

        if (data.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="4" style="text-align:center;color:#888;">
                        ยังไม่มีรายการยืม
                    </td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = '';

        data.forEach(b => {
            tbody.innerHTML += `
                <tr>
                    <td>${b.book_title}</td>
                    <td>${b.borrow_date || '-'}</td>
                    <td>${b.due_date || '-'}</td>
                    <td>${b.status}</td>
                </tr>
            `;
        });

    } catch (err) {
        console.error(err);
    }
}
document.addEventListener('DOMContentLoaded', async () => {
    updateNavbarUser();

    const res = await fetch('/api/check-auth', {
        credentials: 'include'
    });

    if (res.ok) {
        loadBooksGrid();
        loadMyBorrowsTable();
        loadBorrowsTable();
    }
});
async function returnBookUser(borrowId) {
    if (!confirm('ยืนยันการคืนหนังสือ?')) return;

    try {
        const res = await fetch(`/api/borrows/${borrowId}/return`, {
            method: 'POST',
            credentials: 'include',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ fine: 0 })
        });

        const data = await res.json();

        if (res.ok) {
            alert('📗 คืนหนังสือเรียบร้อย');
            loadBorrowHistory();   // รีเฟรชตารางทันที
        } else {
            alert(data.error || 'ไม่สามารถคืนหนังสือได้');
        }

    } catch (err) {
        console.error(err);
        alert('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้');
    }
}
function formatDateThai(dateStr) {
    if (!dateStr) return '-';

    const d = new Date(dateStr);
    return d.toLocaleString('th-TH', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}