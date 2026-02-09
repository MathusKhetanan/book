console.log('admin.js loaded');
const API_URL = 'http://localhost:5000/api';
async function loadBorrows() {
    const res = await fetch('/api/borrows', { credentials: 'include' });
    const data = await res.json();

    let available = 0, borrowed = 0, overdue = 0;
    const today = new Date();

    borrowsTable.innerHTML = '';

    data.forEach(b => {
        let statusText = 'กำลังยืม';
        let statusClass = 'borrowed';

        if (b.due_date && new Date(b.due_date) < today) {
            statusText = 'เกินกำหนด';
            statusClass = 'overdue';
            overdue++;
        } else {
            borrowed++;
        }

        borrowsTable.innerHTML += `
            <tr>
                <td>${b.book_title}</td>
                <td>${b.member_name}</td>
                <td>${b.borrow_date}</td>
                <td>${b.due_date}</td>
                <td class="status ${statusClass}">${statusText}</td>
            </tr>
        `;
    });

    borrowedCount.innerText = borrowed;
    overdueCount.innerText = overdue;
}
async function loadBorrowForm() {
    const members = await fetch('/api/members', {
        credentials: 'include'
    }).then(r => r.json());

    const books = await fetch('/api/books', {
        credentials: 'include'
    }).then(r => r.json());

    memberSelect.innerHTML = members.map(m =>
        `<option value="${m.id}">${m.name}</option>`
    ).join('');

    bookSelect.innerHTML = books
        .filter(b => b.available > 0)
        .map(b => `<option value="${b.id}">${b.title}</option>`)
        .join('');
}


async function createBorrow() {
    await fetch('/api/borrows', {
        method: 'POST',
        headers: {'Content-Type':'application/json'},
        credentials: 'include',
        body: JSON.stringify({
            member_id: memberSelect.value,
            book_id: bookSelect.value,
            borrow_days: days.value
        })
    });

    alert('บันทึกการยืมสำเร็จ');
    location.href = '/admin/borrows';
}
async function loadReturnList() {
    const res = await fetch('/api/borrows?status=borrowed', {
        credentials: 'include'
    });
    const data = await res.json();

    returnTable.innerHTML = data.map(b => `
        <tr>
                <td>
        ${b.cover_image 
            ? `<img src="${b.cover_image}" style="height:50px;border-radius:6px;">`
            : '-'}
        </td>
            <td>${b.book_title}</td>
            <td>${b.member_name}</td>
            <td>${b.due_date}</td>
            <td>
                <button onclick="returnBook(${b.id})">คืน</button>
            </td>
        </tr>
    `).join('');
}


async function returnBook(id) {
    await fetch(`/api/borrows/${id}/return`, {
        method: 'POST',
        headers: {'Content-Type':'application/json'},
        credentials: 'include',
        body: JSON.stringify({ fine: 0 })
    });
    alert('คืนหนังสือเรียบร้อย');
    loadReturnList();
}
async function loadHistory() {
    const res = await fetch('/api/borrows', {
        credentials: 'include'
    });
    const data = await res.json();

    historyTable.innerHTML = data.map(h => `
        <tr>
            <td>${h.book_title}</td>
            <td>${h.member_name}</td>
            <td>${h.borrow_date}</td>
            <td>${h.return_date || '-'}</td>
            <td>${h.fine || 0}</td>
        </tr>
    `).join('');
}

async function loadMemberStatus() {
    const res = await fetch('/api/members', {
        credentials: 'include'
    });
    const data = await res.json();

    memberStatus.innerHTML = data.map(m => `
        <tr>
            <td>${m.name}</td>
            <td>${m.email}</td>
            <td>${m.status}</td>
        </tr>
    `).join('');
}
let booksData = [];

async function loadAdminBooks() {
    const res = await fetch('/api/books', { credentials: 'include' });
    booksData = await res.json();
    renderBooks(booksData);
}

function renderBooks(data) {
    const tbody = document.getElementById('booksTable');
    tbody.innerHTML = '';

    data.forEach(b => {
        tbody.innerHTML += `
            <tr>
                <td>
                    ${b.cover_image
                        ? `<img src="${b.cover_image}" style="height:60px;border-radius:8px;">`
                        : '-'}
                </td>
                <td>${b.title}</td>
                <td>${b.author || '-'}</td>
                <td>${b.available}</td>
                <td>
                    <button class="btn-edit" onclick="editBook(${b.id})">แก้ไข</button>
                    <button class="btn-delete" onclick="deleteBook(${b.id})">ลบ</button>
                </td>
            </tr>
        `;
    });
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


/* ===== SEARCH ===== */
function filterBooks() {
    const q = document.getElementById('searchInput').value.toLowerCase();
    const filtered = booksData.filter(b =>
        (b.title || '').toLowerCase().includes(q) ||
        (b.author || '').toLowerCase().includes(q)
    );
    renderBooks(filtered);
}

/* ===== ACTIONS ===== */

function editBook(id) {
    location.href = `/admin/books/edit/${id}`;
}

async function deleteBook(id) {
    if (!confirm('ยืนยันการลบหนังสือ?')) return;

    await fetch(`/api/books/${id}`, {
        method: 'DELETE',
        credentials: 'include'
    });

    loadAdminBooks();
}
/* ===== ADD BOOK ===== */
function openAddBook() {
    document.getElementById('addBookModal').style.display = 'flex';
}

function closeAddBook() {
    document.getElementById('addBookModal').style.display = 'none';
}

async function saveBook() {
    const title = document.getElementById('bookTitle').value;
    const author = document.getElementById('bookAuthor').value;
    const isbn = document.getElementById('bookISBN').value;
    const quantity = document.getElementById('bookQty').value;
    const cover = document.getElementById('bookCover').files[0];

    if (!title) {
        alert('กรุณากรอกชื่อหนังสือ');
        return;
    }

    const formData = new FormData();
    formData.append('title', title);
    formData.append('author', author);
    formData.append('isbn', isbn);
    formData.append('quantity', quantity);

    if (cover) {
        formData.append('cover', cover);
    }

    const res = await fetch('/api/books', {
        method: 'POST',
        credentials: 'include',
        body: formData
    });

    const data = await res.json();

    if (res.ok) {
        alert('เพิ่มหนังสือสำเร็จ');
        closeAddBook();
        loadAdminBooks();
    } else {
        alert(data.error || 'เพิ่มหนังสือไม่สำเร็จ');
    }
}
