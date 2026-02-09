from flask import Flask, render_template, request, jsonify, session, redirect, url_for
from flask_cors import CORS
from werkzeug.utils import secure_filename
import psycopg2
from psycopg2.extras import RealDictCursor
import bcrypt
from datetime import datetime, timedelta
import os
from functools import wraps
import uuid

app = Flask(__name__)
app.secret_key = '4f6ede63-eff4-4e58-a189-a1243b6114b2'
CORS(app, supports_credentials=True)


# Supabase Database Configuration
DB_CONFIG = {
    'host': 'aws-1-ap-southeast-2.pooler.supabase.com',
    'port': 5432,
    'database': 'postgres',
    'user': 'postgres.fdjixgcblddtpwrzqpbo',
    'password': '25484826zxc'
}
UPLOAD_FOLDER = 'static/uploads'
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
# Database Connection
def get_db_connection():
    try:
        conn = psycopg2.connect(**DB_CONFIG)
        return conn
    except Exception as e:
        print(f"Database connection error: {e}")
        return None

# Login Required Decorator
def login_required(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if 'user_id' not in session:
            return jsonify({'error': 'Unauthorized'}), 401
        return f(*args, **kwargs)
    return decorated_function

# Admin Required Decorator
def admin_required(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if 'user_id' not in session:
            return redirect(url_for('index'))
        if session.get('role') != 'admin':
            return redirect(url_for('book'))
        return f(*args, **kwargs)
    return decorated_function
def login_required_page(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if 'user_id' not in session:
            return redirect(url_for('index'))
        return f(*args, **kwargs)
    return decorated_function


def admin_required_page(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if session.get('role') != 'admin':
            return redirect(url_for('index'))
        return f(*args, **kwargs)
    return decorated_function


# ===================== ROUTES =====================

@app.route('/')
def index():
    return render_template('index.html')
@app.route('/book')
def book():
    return render_template('book.html')



# ===================== AUTHENTICATION =====================

@app.route('/api/register', methods=['POST'])
def register():
    try:
        data = request.json
        name = data.get('name')
        email = data.get('email')
        password = data.get('password')

        if not all([name, email, password]):
            return jsonify({'error': 'กรุณากรอกข้อมูลให้ครบถ้วน'}), 400

        # Hash password
        hashed_password = bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt())

        conn = get_db_connection()
        if not conn:
            return jsonify({'error': 'Database connection failed'}), 500

        cursor = conn.cursor()
        
        # Check if email exists
        cursor.execute("SELECT id FROM users WHERE email = %s", (email,))
        if cursor.fetchone():
            cursor.close()
            conn.close()
            return jsonify({'error': 'อีเมลนี้ถูกใช้งานแล้ว'}), 400

        # Insert new user
        cursor.execute(
            "INSERT INTO users (name, email, password, role) VALUES (%s, %s, %s, %s) RETURNING id",
            (name, email, hashed_password.decode('utf-8'), 'staff')
        )
        user_id = cursor.fetchone()[0]
        conn.commit()
        cursor.close()
        conn.close()

        return jsonify({
            'message': 'สมัครสมาชิกสำเร็จ',
            'user_id': user_id
        }), 201

    except Exception as e:
        print(f"Registration error: {e}")
        return jsonify({'error': 'เกิดข้อผิดพลาดในการสมัครสมาชิก'}), 500

@app.route('/api/login', methods=['POST'])
def login():
    try:
        data = request.json
        email = data.get('email')
        password = data.get('password')

        if not all([email, password]):
            return jsonify({'error': 'กรุณากรอกอีเมลและรหัสผ่าน'}), 400

        conn = get_db_connection()
        if not conn:
            return jsonify({'error': 'Database connection failed'}), 500

        cursor = conn.cursor(cursor_factory=RealDictCursor)
        cursor.execute(
            "SELECT id, name, email, password, role FROM users WHERE email = %s",
            (email,)
        )
        user = cursor.fetchone()
        cursor.close()
        conn.close()

        if not user:
            return jsonify({'error': 'อีเมลหรือรหัสผ่านไม่ถูกต้อง'}), 401

        # Verify password
        if not bcrypt.checkpw(password.encode('utf-8'), user['password'].encode('utf-8')):
            return jsonify({'error': 'อีเมลหรือรหัสผ่านไม่ถูกต้อง'}), 401

        # Set session
        session['user_id'] = user['id']
        session['name'] = user['name']
        session['email'] = user['email']
        session['role'] = user['role']

        return jsonify({
            'message': 'เข้าสู่ระบบสำเร็จ',
            'user': {
                'id': user['id'],
                'name': user['name'],
                'email': user['email'],
                'role': user['role']
            }
        }), 200

    except Exception as e:
        print(f"Login error: {e}")
        return jsonify({'error': 'เกิดข้อผิดพลาดในการเข้าสู่ระบบ'}), 500

@app.route('/api/logout', methods=['POST'])
def logout():
    session.clear()
    return jsonify({'message': 'ออกจากระบบสำเร็จ'})

@app.route('/api/check-auth', methods=['GET'])
def check_auth():
    if 'user_id' in session:
        return jsonify({
            'authenticated': True,
            'user': {
                'id': session['user_id'],
                'name': session['name'],
                'email': session['email'],
                'role': session['role']
            }
        }), 200
    return jsonify({'authenticated': False}), 200
@app.route('/admin')
@login_required_page
@admin_required_page
def admin_dashboard():
    return render_template('admin/dashboard.html')


@app.route('/admin/books')
@login_required
@admin_required
def admin_books():
    return render_template('admin/books.html')


@app.route('/admin/members')
@login_required
@admin_required
def admin_members():
    return render_template('admin/members.html')


@app.route('/admin/borrows')
@login_required
@admin_required
def admin_borrows():
    return render_template('admin/borrows.html')


@app.route('/admin/history')
@login_required
@admin_required
def admin_history():
    return render_template('admin/history.html')
@app.route('/api/admin/dashboard', methods=['GET'])
@login_required
@admin_required
def admin_dashboard_data():
    conn = get_db_connection()
    cursor = conn.cursor(cursor_factory=RealDictCursor)

    cursor.execute("SELECT COUNT(*) FROM books")
    books = cursor.fetchone()['count']

    cursor.execute("SELECT COUNT(*) FROM members")
    members = cursor.fetchone()['count']

    cursor.execute("SELECT COUNT(*) FROM borrows WHERE status='borrowed'")
    borrowed = cursor.fetchone()['count']

    cursor.execute("""
        SELECT COUNT(*) FROM borrows 
        WHERE status='borrowed' AND due_date < CURRENT_DATE
    """)
    overdue = cursor.fetchone()['count']

    cursor.close()
    conn.close()

    return jsonify({
        'books': books,
        'members': members,
        'borrowed': borrowed,
        'overdue': overdue
    })

# ===================== BOOKS =====================

@app.route('/api/books', methods=['GET'])
@login_required
def get_books():
    try:
        conn = get_db_connection()
        cursor = conn.cursor(cursor_factory=RealDictCursor)
        
        search = request.args.get('search', '')
        category_id = request.args.get('category_id', '')
        
        query = """
            SELECT b.*, c.name as category_name 
            FROM books b
            LEFT JOIN categories c ON b.category_id = c.id
            WHERE 1=1
        """
        params = []
        
        if search:
            query += " AND (b.title ILIKE %s OR b.author ILIKE %s OR b.isbn ILIKE %s)"
            search_param = f"%{search}%"
            params.extend([search_param, search_param, search_param])
        
        if category_id:
            query += " AND b.category_id = %s"
            params.append(category_id)
        
        query += " ORDER BY b.created_at DESC"
        
        cursor.execute(query, params)
        books = cursor.fetchall()
        cursor.close()
        conn.close()
        
        return jsonify(books), 200
    
    except Exception as e:
        print(f"Get books error: {e}")
        return jsonify({'error': 'เกิดข้อผิดพลาด'}), 500

@app.route('/api/books/<int:book_id>', methods=['GET'])
@login_required
def get_book(book_id):
    try:
        conn = get_db_connection()
        cursor = conn.cursor(cursor_factory=RealDictCursor)
        cursor.execute("""
            SELECT b.*, c.name as category_name 
            FROM books b
            LEFT JOIN categories c ON b.category_id = c.id
            WHERE b.id = %s
        """, (book_id,))
        book = cursor.fetchone()
        cursor.close()
        conn.close()
        
        if not book:
            return jsonify({'error': 'ไม่พบหนังสือ'}), 404
        
        return jsonify(book), 200
    
    except Exception as e:
        print(f"Get book error: {e}")
        return jsonify({'error': 'เกิดข้อผิดพลาด'}), 500

@app.route('/api/books', methods=['POST'])
@admin_required
def add_book():
    try:
        title = request.form.get('title')
        author = request.form.get('author')
        isbn = request.form.get('isbn')
        quantity = int(request.form.get('quantity', 1))

        cover_file = request.files.get('cover')
        cover_path = None

        # 📸 ถ้ามีการอัปโหลดรูป
        if cover_file:
            filename = secure_filename(cover_file.filename)
            ext = filename.rsplit('.', 1)[-1]
            new_name = f"{uuid.uuid4()}.{ext}"
            save_path = os.path.join(UPLOAD_FOLDER, new_name)
            cover_file.save(save_path)

            cover_path = f"/static/uploads/{new_name}"

        conn = get_db_connection()
        cursor = conn.cursor()

        cursor.execute("""
            INSERT INTO books (title, author, isbn, quantity, available, cover_image)
            VALUES (%s, %s, %s, %s, %s, %s)
        """, (
            title,
            author,
            isbn,
            quantity,
            quantity,
            cover_path
        ))

        conn.commit()
        cursor.close()
        conn.close()

        return jsonify({'message': 'เพิ่มหนังสือสำเร็จ'}), 201

    except Exception as e:
        print(e)
        return jsonify({'error': 'เพิ่มหนังสือไม่สำเร็จ'}), 500


@app.route('/api/books/<int:book_id>', methods=['PUT'])
@admin_required
def update_book(book_id):
    try:
        data = request.json
        
        conn = get_db_connection()
        cursor = conn.cursor(cursor_factory=RealDictCursor)
        
        cursor.execute("""
            UPDATE books 
            SET title = %s, author = %s, isbn = %s, category_id = %s,
                publisher = %s, publish_year = %s, quantity = %s,
                location = %s, description = %s
            WHERE id = %s
            RETURNING *
        """, (
            data.get('title'),
            data.get('author'),
            data.get('isbn'),
            data.get('category_id'),
            data.get('publisher'),
            data.get('publish_year'),
            data.get('quantity'),
            data.get('location'),
            data.get('description'),
            book_id
        ))
        
        updated_book = cursor.fetchone()
        conn.commit()
        cursor.close()
        conn.close()
        
        if not updated_book:
            return jsonify({'error': 'ไม่พบหนังสือ'}), 404
        
        return jsonify({
            'message': 'แก้ไขหนังสือสำเร็จ',
            'book': updated_book
        }), 200
    
    except Exception as e:
        print(f"Update book error: {e}")
        return jsonify({'error': 'เกิดข้อผิดพลาด'}), 500

@app.route('/api/books/<int:book_id>', methods=['DELETE'])
@admin_required
def delete_book(book_id):
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        
        # Check if book has active borrows
        cursor.execute("""
            SELECT COUNT(*) FROM borrows 
            WHERE book_id = %s AND status = 'borrowed'
        """, (book_id,))
        
        if cursor.fetchone()[0] > 0:
            cursor.close()
            conn.close()
            return jsonify({'error': 'ไม่สามารถลบหนังสือที่มีการยืมอยู่'}), 400
        
        cursor.execute("DELETE FROM books WHERE id = %s", (book_id,))
        conn.commit()
        cursor.close()
        conn.close()
        
        return jsonify({'message': 'ลบหนังสือสำเร็จ'}), 200
    
    except Exception as e:
        print(f"Delete book error: {e}")
        return jsonify({'error': 'เกิดข้อผิดพลาด'}), 500

# ===================== MEMBERS =====================

@app.route('/api/members', methods=['GET'])
@login_required
def get_members():
    try:
        conn = get_db_connection()
        cursor = conn.cursor(cursor_factory=RealDictCursor)
        
        search = request.args.get('search', '')
        
        query = "SELECT * FROM members WHERE 1=1"
        params = []
        
        if search:
            query += " AND (name ILIKE %s OR member_code ILIKE %s OR email ILIKE %s)"
            search_param = f"%{search}%"
            params.extend([search_param, search_param, search_param])
        
        query += " ORDER BY created_at DESC"
        
        cursor.execute(query, params)
        members = cursor.fetchall()
        cursor.close()
        conn.close()
        
        return jsonify(members), 200
    
    except Exception as e:
        print(f"Get members error: {e}")
        return jsonify({'error': 'เกิดข้อผิดพลาด'}), 500

@app.route('/api/members', methods=['POST'])
@admin_required
def add_member():
    try:
        data = request.json
        
        conn = get_db_connection()
        cursor = conn.cursor(cursor_factory=RealDictCursor)
        
        cursor.execute("""
            INSERT INTO members (member_code, name, email, phone, address, member_type)
            VALUES (%s, %s, %s, %s, %s, %s)
            RETURNING *
        """, (
            data.get('member_code'),
            data.get('name'),
            data.get('email'),
            data.get('phone'),
            data.get('address'),
            data.get('member_type', 'student')
        ))
        
        new_member = cursor.fetchone()
        conn.commit()
        cursor.close()
        conn.close()
        
        return jsonify({
            'message': 'เพิ่มสมาชิกสำเร็จ',
            'member': new_member
        }), 201
    
    except Exception as e:
        print(f"Add member error: {e}")
        return jsonify({'error': 'เกิดข้อผิดพลาด'}), 500

@app.route('/api/members/<int:member_id>', methods=['PUT'])
@admin_required
def update_member(member_id):
    try:
        data = request.json
        
        conn = get_db_connection()
        cursor = conn.cursor(cursor_factory=RealDictCursor)
        
        cursor.execute("""
            UPDATE members 
            SET name = %s, email = %s, phone = %s, address = %s,
                member_type = %s, status = %s
            WHERE id = %s
            RETURNING *
        """, (
            data.get('name'),
            data.get('email'),
            data.get('phone'),
            data.get('address'),
            data.get('member_type'),
            data.get('status'),
            member_id
        ))
        
        updated_member = cursor.fetchone()
        conn.commit()
        cursor.close()
        conn.close()
        
        if not updated_member:
            return jsonify({'error': 'ไม่พบสมาชิก'}), 404
        
        return jsonify({
            'message': 'แก้ไขสมาชิกสำเร็จ',
            'member': updated_member
        }), 200
    
    except Exception as e:
        print(f"Update member error: {e}")
        return jsonify({'error': 'เกิดข้อผิดพลาด'}), 500

@app.route('/api/members/<int:member_id>', methods=['DELETE'])
@admin_required
def delete_member(member_id):
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        
        # Check if member has active borrows
        cursor.execute("""
            SELECT COUNT(*) FROM borrows 
            WHERE member_id = %s AND status = 'borrowed'
        """, (member_id,))
        
        if cursor.fetchone()[0] > 0:
            cursor.close()
            conn.close()
            return jsonify({'error': 'ไม่สามารถลบสมาชิกที่มีการยืมหนังสืออยู่'}), 400
        
        cursor.execute("DELETE FROM members WHERE id = %s", (member_id,))
        conn.commit()
        cursor.close()
        conn.close()
        
        return jsonify({'message': 'ลบสมาชิกสำเร็จ'}), 200
    
    except Exception as e:
        print(f"Delete member error: {e}")
        return jsonify({'error': 'เกิดข้อผิดพลาด'}), 500

# ===================== BORROWS =====================

@app.route('/api/borrows', methods=['GET'])
@login_required
def get_borrows():
    try:
        conn = get_db_connection()
        cursor = conn.cursor(cursor_factory=RealDictCursor)
        
        status = request.args.get('status', '')
        
        query = """
            SELECT b.*, m.name as member_name, m.member_code,
                   bk.title as book_title, bk.author,
                   u.name as borrowed_by_name
            FROM borrows b
            JOIN members m ON b.member_id = m.id
            JOIN books bk ON b.book_id = bk.id
            LEFT JOIN users u ON b.borrowed_by = u.id
            WHERE 1=1
        """
        params = []
        
        if status:
            query += " AND b.status = %s"
            params.append(status)
        
        query += " ORDER BY b.created_at DESC"
        
        cursor.execute(query, params)
        borrows = cursor.fetchall()
        cursor.close()
        conn.close()
        
        return jsonify(borrows), 200
    
    except Exception as e:
        print(f"Get borrows error: {e}")
        return jsonify({'error': 'เกิดข้อผิดพลาด'}), 500

@app.route('/api/borrows', methods=['POST'])
@login_required
def borrow_book():
    try:
        data = request.json
        member_id = data.get('member_id')
        book_id = data.get('book_id')
        borrow_days = data.get('borrow_days', 7)
        
        conn = get_db_connection()
        cursor = conn.cursor(cursor_factory=RealDictCursor)
        
        # Check book availability
        cursor.execute("SELECT available FROM books WHERE id = %s", (book_id,))
        book = cursor.fetchone()
        
        if not book or book['available'] <= 0:
            cursor.close()
            conn.close()
            return jsonify({'error': 'หนังสือไม่พร้อมให้ยืม'}), 400
        
        # Create borrow record
        borrow_date = datetime.now().date()
        due_date = borrow_date + timedelta(days=borrow_days)
        
        cursor.execute("""
            INSERT INTO borrows (member_id, book_id, borrow_date, due_date, 
                               borrowed_by, status)
            VALUES (%s, %s, %s, %s, %s, %s)
            RETURNING *
        """, (member_id, book_id, borrow_date, due_date, 
              session['user_id'], 'borrowed'))
        
        new_borrow = cursor.fetchone()
        
        # Update book availability
        cursor.execute("""
            UPDATE books 
            SET available = available - 1 
            WHERE id = %s
        """, (book_id,))
        
        conn.commit()
        cursor.close()
        conn.close()
        
        return jsonify({
            'message': 'ยืมหนังสือสำเร็จ',
            'borrow': new_borrow
        }), 201
    
    except Exception as e:
        print(f"Borrow book error: {e}")
        return jsonify({'error': 'เกิดข้อผิดพลาด'}), 500

@app.route('/api/borrows/<int:borrow_id>/return', methods=['POST'])
@login_required
def return_book(borrow_id):
    try:
        data = request.json
        fine = data.get('fine', 0)
        
        conn = get_db_connection()
        cursor = conn.cursor(cursor_factory=RealDictCursor)
        
        # Get borrow info
        cursor.execute("""
            SELECT book_id FROM borrows WHERE id = %s AND status = 'borrowed'
        """, (borrow_id,))
        
        borrow = cursor.fetchone()
        
        if not borrow:
            cursor.close()
            conn.close()
            return jsonify({'error': 'ไม่พบรายการยืม'}), 404
        
        # Update borrow record
        cursor.execute("""
            UPDATE borrows 
            SET return_date = %s, status = 'returned', fine = %s
            WHERE id = %s
        """, (datetime.now().date(), fine, borrow_id))
        
        # Update book availability
        cursor.execute("""
            UPDATE books 
            SET available = available + 1 
            WHERE id = %s
        """, (borrow['book_id'],))
        
        conn.commit()
        cursor.close()
        conn.close()
        
        return jsonify({'message': 'คืนหนังสือสำเร็จ'}), 200
    
    except Exception as e:
        print(f"Return book error: {e}")
        return jsonify({'error': 'เกิดข้อผิดพลาด'}), 500

# ===================== CATEGORIES =====================

@app.route('/api/categories', methods=['GET'])
@login_required
def get_categories():
    try:
        conn = get_db_connection()
        cursor = conn.cursor(cursor_factory=RealDictCursor)
        cursor.execute("SELECT * FROM categories ORDER BY name")
        categories = cursor.fetchall()
        cursor.close()
        conn.close()
        
        return jsonify(categories), 200
    
    except Exception as e:
        print(f"Get categories error: {e}")
        return jsonify({'error': 'เกิดข้อผิดพลาด'}), 500

# ===================== DASHBOARD STATS =====================

@app.route('/api/dashboard/stats', methods=['GET'])
@login_required
def get_dashboard_stats():
    try:
        conn = get_db_connection()
        cursor = conn.cursor(cursor_factory=RealDictCursor)
        
        # Total books
        cursor.execute("SELECT COUNT(*) as total FROM books")
        total_books = cursor.fetchone()['total']
        
        # Total members
        cursor.execute("SELECT COUNT(*) as total FROM members WHERE status = 'active'")
        total_members = cursor.fetchone()['total']
        
        # Active borrows
        cursor.execute("SELECT COUNT(*) as total FROM borrows WHERE status = 'borrowed'")
        active_borrows = cursor.fetchone()['total']
        
        # Overdue books
        cursor.execute("""
            SELECT COUNT(*) as total FROM borrows 
            WHERE status = 'borrowed' AND due_date < CURRENT_DATE
        """)
        overdue_books = cursor.fetchone()['total']
        
        cursor.close()
        conn.close()
        
        return jsonify({
            'total_books': total_books,
            'total_members': total_members,
            'active_borrows': active_borrows,
            'overdue_books': overdue_books
        }), 200
    
    except Exception as e:
        print(f"Get stats error: {e}")
        return jsonify({'error': 'เกิดข้อผิดพลาด'}), 500
app.config.update(
    SESSION_COOKIE_SAMESITE="Lax",
    SESSION_COOKIE_SECURE=False
)



if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)