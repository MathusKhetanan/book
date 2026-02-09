console.log('admin.js loaded');
const API_URL = '/api';

async function loadBorrows() {
    const res = await fetch('/api/admin/borrows', {
        credentials: 'include'
    });

    const data = await res.json();

    const tbody = document.getElementById('borrowsTable');
    const borrowedCount = document.getElementById('borrowedCount');
    const overdueCount = document.getElementById('overdueCount');

    tbody.innerHTML = '';

    let borrowed = 0;
    let overdue = 0;
    const today = new Date();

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

        tbody.innerHTML += `
            <tr>
                <td>${b.book_title}</td>
                <td>${b.member_name}</td>
                <td>${formatDateThai(b.borrow_date)}</td>
                <td>${formatDateThai(b.due_date)}</td>
                <td class="${statusClass}">${statusText}</td>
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
    const res = await fetch('/api/admin/returns', {
        credentials: 'include'
    });

    const data = await res.json();
    const table = document.getElementById('returnTable');

    table.innerHTML = '';

    data.forEach(b => {
        table.innerHTML += `
            <tr>
                <td>${b.book_title}</td>
                <td>${b.member_name}</td>
                <td>${formatDateThai(b.borrow_date)}</td>
                <td>${formatDateThai(b.due_date)}</td>
                <td>
                    <button onclick="returnBook(${b.id})"
                        class="btn-return">
                        คืน
                    </button>
                </td>
            </tr>
        `;
    });
}


async function returnBook(id) {
    await fetch(`/api/borrows/${id}/return`, {
        method: 'POST',
        headers: {'Content-Type':'application/json'},
        credentials: 'include',
        body: JSON.stringify({})
    });
    alert('คืนหนังสือเรียบร้อย');
    loadReturnList();
}
async function loadHistory() {
    const res = await fetch('/api/admin/borrows', {
        credentials: 'include'
    });

    const data = await res.json();

    if ($.fn.DataTable.isDataTable('#historyDataTable')) {
        $('#historyDataTable').DataTable().clear().destroy();
    }

    $('#historyDataTable').DataTable({
        data: data,
        responsive: true,
        pageLength: 10,
        language: {
            search: "ค้นหา:",
            lengthMenu: "แสดง _MENU_ รายการ",
            info: "แสดง _START_ ถึง _END_ จาก _TOTAL_ รายการ",
            zeroRecords: "ไม่พบข้อมูล",
            paginate: {
                previous: "ก่อนหน้า",
                next: "ถัดไป"
            }
        },
        columns: [
            { data: 'book_title', defaultContent: '-' },
            { data: 'member_name', defaultContent: '-' },
            {
                data: 'borrow_date',
                render: d => formatDateThai(d)
            },
            {
                data: 'return_date',
                render: d => d ? formatDateThai(d) : '-'
            },
        ]
    });
}



async function loadMemberStatus() {
    const tbody = document.getElementById('memberStatus');
    if (!tbody) return;

    try {
        const res = await fetch('/api/admin/users'); // ใช้ relative path
        const users = await res.json();

        tbody.innerHTML = '';

        if (!Array.isArray(users) || users.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="3" style="text-align:center;color:#888;">
                        ไม่มีข้อมูลสมาชิก
                    </td>
                </tr>
            `;
            return;
        }

        users.forEach(u => {
    tbody.innerHTML += `
        <tr>
            <td>${u.name}</td>
            <td>${u.email}</td>
            <td>
                <span class="role-badge ${u.role === 'admin' ? 'role-admin' : 'role-user'}">
                    ${u.role}
                </span>
            </td>
        </tr>
    `;
});


    } catch (err) {
        console.error(err);
        tbody.innerHTML = `
            <tr>
                <td colspan="3" style="text-align:center;color:red;">
                    โหลดข้อมูลไม่สำเร็จ
                </td>
            </tr>
        `;
    }
}

async function logout() {
    try {
        const res = await fetch('/api/logout', {
            method: 'POST',
            credentials: 'include'
        });

        const data = await res.json();

        alert(data.message || 'ออกจากระบบสำเร็จ');

        // ล้าง localStorage (เผื่อมีใช้)
        localStorage.removeItem('user');

        // กลับหน้าหลัก
        window.location.href = '/';

    } catch (err) {
        console.error(err);
        alert('ไม่สามารถออกจากระบบได้');
    }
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
    if (!confirm('ยืนยันการลบหนังสือเล่มนี้?')) return;

    const res = await fetch(`/api/books/${id}`, {
        method: 'DELETE',
        credentials: 'include'
    });

    const data = await res.json();

    if (res.ok) {
        alert('ลบหนังสือสำเร็จ');

        // ⭐ รีเฟรชตารางทันที
        $('#booksDataTable').DataTable().ajax.reload(null, false);
    } else {
        alert(data.error || 'ลบหนังสือไม่สำเร็จ');
    }
}
 let editingBookId = null;

async function openEditBook(id) {
    editingBookId = id;

    const res = await fetch(`/api/books/${id}`, {
        credentials: 'include'
    });

    const book = await res.json();

    document.getElementById('bookTitle').value = book.title || '';
    document.getElementById('bookAuthor').value = book.author || '';
    document.getElementById('bookISBN').value = book.isbn || '';
    document.getElementById('bookQty').value = book.quantity || 1;

    document.getElementById('addBookModal').style.display = 'flex';
}

/* ===== ADD BOOK ===== */
function openAddBook() {
    document.getElementById('addBookModal').style.display = 'flex';
}

function closeAddBook() {
    document.getElementById('addBookModal').style.display = 'none';
    editingBookId = null;
}
async function saveBook() {
    const title = bookTitle.value;
    const author = bookAuthor.value;
    const isbn = bookISBN.value;
    const quantity = bookQty.value;
    const cover = bookCover.files[0];

    if (!title) {
        alert('กรุณากรอกชื่อหนังสือ');
        return;
    }

    // ================== EDIT ==================
    if (editingBookId) {
        const res = await fetch(`/api/books/${editingBookId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({
                title,
                author,
                isbn,
                quantity
            })
        });

        const data = await res.json();

        if (res.ok) {
            alert('แก้ไขหนังสือสำเร็จ');
            closeAddBook();
            $('#booksDataTable').DataTable().ajax.reload(null, false);
        } else {
            alert(data.error || 'แก้ไขไม่สำเร็จ');
        }

        return;
    }

    // ================== ADD ==================
    const formData = new FormData();
    formData.append('title', title);
    formData.append('author', author);
    formData.append('isbn', isbn);
    formData.append('quantity', quantity);
    if (cover) formData.append('cover', cover);

    const res = await fetch('/api/books', {
        method: 'POST',
        credentials: 'include',
        body: formData
    });

    const data = await res.json();

    if (res.ok) {
        alert('เพิ่มหนังสือสำเร็จ');
        closeAddBook();
        $('#booksDataTable').DataTable().ajax.reload(null, false);
    } else {
        alert(data.error || 'เพิ่มไม่สำเร็จ');
    }
}
    
    
function filterMembers() {
    const q = document.getElementById('searchInput').value.toLowerCase();
    const rows = document.querySelectorAll('#memberStatus tr');

    rows.forEach(row => {
        const name = row.children[0]?.innerText.toLowerCase() || '';
        row.style.display = name.includes(q) ? '' : 'none';
    });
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

async function loadDashboard() {
    try {
        const res = await fetch('/api/admin/dashboard', {
            credentials: 'include'
        });

        if (!res.ok) {
            console.error('โหลดข้อมูล dashboard ไม่ได้');
            return;
        }

        const data = await res.json();

        document.getElementById('booksCount').innerText = data.books ?? 0;
        document.getElementById('membersCount').innerText = data.members ?? 0;
        document.getElementById('borrowedCount').innerText = data.borrowed ?? 0;
        document.getElementById('overdueCount').innerText = data.overdue ?? 0;

    } catch (err) {
        console.error('Dashboard error:', err);
    }
}
async function loadMembersTable() {
    const res = await fetch('/api/admin/users', {
        credentials: 'include'
    });

    const data = await res.json();

    if ($.fn.DataTable.isDataTable('#membersDataTable')) {
        $('#membersDataTable').DataTable().clear().destroy();
    }

    $('#membersDataTable').DataTable({
        data: data,
        responsive: true,
        pageLength: 10,
        language: {
            search: "ค้นหา:",
            lengthMenu: "แสดง _MENU_ รายการ",
            info: "แสดง _START_ ถึง _END_ จาก _TOTAL_ รายการ",
            zeroRecords: "ไม่พบข้อมูล",
            paginate: {
                previous: "ก่อนหน้า",
                next: "ถัดไป"
            }
        },
        columns: [
            { data: 'name', defaultContent: '-' },
            { data: 'email', defaultContent: '-' },
            {
                data: 'role',
                render: r => `
                    <span class="role-badge ${r === 'admin' ? 'role-admin' : 'role-user'}">
                        ${r}
                    </span>
                `
            }
        ]
    });
}
let booksTable;

function loadBooksTable() {
    booksTable = $('#booksDataTable').DataTable({
        ajax: {
            url: '/api/books',
            dataSrc: '',
            xhrFields: { withCredentials: true }
        },
        responsive: true,
        pageLength: 10,
        columns: [
            {
                data: 'cover_image',
                render: img =>
                    img ? `<img src="${img}" style="height:60px;border-radius:8px;">` : '-'
            },
            { data: 'title' },
            { data: 'author', defaultContent: '-' },
            { data: 'available' },
            {
                data: null,
                orderable: false,
render: row => `
    <button class="btn-edit" onclick="openEditBook(${row.id})">✏️</button>
    <button class="btn-delete" onclick="deleteBook(${row.id})">🗑</button>
`
            }
        ]
    });
}

