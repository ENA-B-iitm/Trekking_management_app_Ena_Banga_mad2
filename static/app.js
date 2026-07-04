const { createApp, nextTick } = Vue;

createApp({
  data() {
    return {
      user: null,
      mode: "login",
      message: "",
      error: "",
      auth: { name: "", email: "", password: "", contact: "", role: "user" },
      dashboard: {},
      treks: [],
      bookings: [],
      users: [],
      filters: { q: "", difficulty: "", location: "", duration: "" },
      userSearch: { q: "", role: "" },
      trekForm: this.emptyTrek(),
      staffForm: { name: "", email: "", password: "", contact: "" },
      profileForm: { name: "", contact: "" },
      chart: null,
    };
  },
  computed: {
    staffOptions() {
      return this.users.filter((u) => u.role === "staff");
    },
    canManageTreks() {
      return this.user && ["admin", "staff"].includes(this.user.role);
    },
  },
  methods: {
    emptyTrek() {
      const today = new Date();
      const start = new Date(today.getTime() + 7 * 86400000).toISOString().slice(0, 10);
      const end = new Date(today.getTime() + 10 * 86400000).toISOString().slice(0, 10);
      return {
        id: null,
        name: "",
        location: "",
        difficulty: "Easy",
        duration_days: 3,
        available_slots: 20,
        assigned_staff_id: "",
        status: "Open",
        start_date: start,
        end_date: end,
        notes: "",
      };
    },
    async api(path, options = {}) {
      const response = await fetch(path, {
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        ...options,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Something went wrong");
      return data;
    },
    flash(message) {
      this.message = message;
      this.error = "";
      setTimeout(() => (this.message = ""), 3500);
    },
    fail(error) {
      this.error = error.message || String(error);
      this.message = "";
    },
    async bootstrap() {
      const data = await this.api("/api/me");
      this.user = data.user;
      if (this.user) await this.refreshAll();
    },
    async login() {
      try {
        const data = await this.api("/api/login", { method: "POST", body: JSON.stringify(this.auth) });
        this.user = data.user;
        this.profileForm = { name: this.user.name, contact: this.user.contact || "" };
        await this.refreshAll();
        this.flash("Signed in");
      } catch (error) {
        this.fail(error);
      }
    },
    async register() {
      try {
        const data = await this.api("/api/register", { method: "POST", body: JSON.stringify(this.auth) });
        this.user = data.user;
        this.profileForm = { name: this.user.name, contact: this.user.contact || "" };
        await this.refreshAll();
        this.flash("Account created");
      } catch (error) {
        this.fail(error);
      }
    },
    async logout() {
      await this.api("/api/logout", { method: "POST" });
      this.user = null;
      this.auth.email = '';
      this.auth.password = '';
      this.dashboard = {};
      this.treks = [];
      this.bookings = [];
      this.users = [];
    },
    async refreshAll() {
      await Promise.all([this.loadDashboard(), this.loadTreks(), this.loadBookings()]);
      if (this.user.role === "admin") await this.loadUsers();
      this.profileForm = { name: this.user.name, contact: this.user.contact || "" };
      await nextTick();
      this.drawChart();
    },
    async loadDashboard() {
      this.dashboard = await this.api("/api/dashboard");
    },
    async loadTreks() {
      const query = new URLSearchParams(Object.entries(this.filters).filter(([, v]) => v)).toString();
      const data = await this.api(`/api/treks${query ? `?${query}` : ""}`);
      this.treks = data.treks;
    },
    async loadBookings() {
      const data = await this.api("/api/bookings");
      this.bookings = data.bookings;
    },
    async loadUsers() {
      const query = new URLSearchParams(Object.entries(this.userSearch).filter(([, v]) => v)).toString();
      const data = await this.api(`/api/users${query ? `?${query}` : ""}`);
      this.users = data.users;
    },
    async saveTrek() {
      try {
        const body = JSON.stringify(this.trekForm);
        if (this.trekForm.id) {
          await this.api(`/api/treks/${this.trekForm.id}`, { method: "PUT", body });
          this.flash("Trek updated");
        } else {
          await this.api("/api/treks", { method: "POST", body });
          this.flash("Trek created");
        }
        this.trekForm = this.emptyTrek();
        await this.refreshAll();
      } catch (error) {
        this.fail(error);
      }
    },
    editTrek(trek) {
      this.trekForm = { ...trek, assigned_staff_id: trek.assigned_staff_id || "" };
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    async deleteTrek(id) {
      if (!confirm("Remove this trek?")) return;
      try {
        await this.api(`/api/treks/${id}`, { method: "DELETE" });
        await this.refreshAll();
        this.flash("Trek removed");
      } catch (error) {
        this.fail(error);
      }
    },
    async addStaff() {
      try {
        await this.api("/api/staff", { method: "POST", body: JSON.stringify(this.staffForm) });
        this.staffForm = { name: "", email: "", password: "", contact: "" };
        await this.loadUsers();
        this.flash("Staff added");
      } catch (error) {
        this.fail(error);
      }
    },
    async setUserStatus(id, status) {
      try {
        await this.api(`/api/users/${id}/status`, { method: "PUT", body: JSON.stringify({ status }) });
        await this.loadUsers();
        this.flash("Status updated");
      } catch (error) {
        this.fail(error);
      }
    },
    async book(trek) {
      try {
        await this.api("/api/bookings", { method: "POST", body: JSON.stringify({ trek_id: trek.id }) });
        await this.refreshAll();
        this.flash("Booking confirmed");
      } catch (error) {
        this.fail(error);
      }
    },
    async setBookingStatus(booking, status) {
      try {
        await this.api(`/api/bookings/${booking.id}`, { method: "PUT", body: JSON.stringify({ status }) });
        await this.refreshAll();
        this.flash("Booking updated");
      } catch (error) {
        this.fail(error);
      }
    },
    async updateProfile() {
      try {
        const data = await this.api("/api/profile", { method: "PUT", body: JSON.stringify(this.profileForm) });
        this.user = data.user;
        this.flash("Profile updated");
      } catch (error) {
        this.fail(error);
      }
    },
    async exportHistory() {
      try {
        const data = await this.api("/api/exports/bookings", { method: "POST" });
        this.flash(`Export started: ${data.task_id}`);
      } catch (error) {
        this.fail(error);
      }
    },
    drawChart() {
      if (!this.$refs.popularChart || this.user?.role !== "admin") return;
      if (this.chart) this.chart.destroy();
      const popular = this.dashboard.popular || [];
      this.chart = new Chart(this.$refs.popularChart, {
        type: "bar",
        data: {
          labels: popular.map((item) => item.name),
          datasets: [{ label: "Bookings", data: popular.map((item) => item.bookings), backgroundColor: "#276749" }],
        },
        options: { responsive: true, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } },
      });
    },
  },
  mounted() {
    this.bootstrap().catch(() => {});
    this.auth.email = '';
    this.auth.password = '';
  },
  template: `
    <div>
      <nav class="topbar">
        <div class="container py-3 d-flex align-items-center justify-content-between gap-3">
          <div class="d-flex align-items-center gap-3">
            
            <div>
              <h1 class="h4 mb-0">Trekking Management</h1>
              <div class="small text-muted">Routes, staff, bookings and reports</div>
            </div>
          </div>
          <div v-if="user" class="d-flex align-items-center gap-2">
            <span class="badge text-bg-success text-capitalize">{{ user.role }}</span>
            <span class="small d-none d-md-inline">{{ user.name }}</span>
            <button class="btn btn-outline-secondary btn-sm" @click="logout">Logout</button>
          </div>
        </div>
      </nav>

      <main class="container py-4">
        <div v-if="message" class="alert alert-success">{{ message }}</div>
        <div v-if="error" class="alert alert-danger">{{ error }}</div>

        <section v-if="!user" class="row justify-content-center">
          <div class="col-lg-5">
            <div class="panel p-4">
              <div class="btn-group w-100 mb-4">
                <button class="btn" :class="mode === 'login' ? 'btn-success' : 'btn-outline-success'" @click="mode = 'login'">Login</button>
                <button class="btn" :class="mode === 'register' ? 'btn-success' : 'btn-outline-success'" @click="mode = 'register'">Register Trekker</button>
              </div>
              <form @submit.prevent=\"mode === 'login' ? login() : register()\" autocomplete=\"off\">
                <div v-if="mode === 'register'" class="mb-3">
                  <label class="form-label">Name</label>
                  <input v-model="auth.name" class="form-control" required>
                </div>
                <div class="mb-3">
                  <label class="form-label">Email</label>
                  <input v-model=\"auth.email\" type=\"email\" class=\"form-control\" required autocomplete=\"off\">
                <div v-if="mode === 'register'" class="mb-3">
                  <label class="form-label">Contact</label>
                  <input v-model="auth.contact" class="form-control">
                </div>
                <div v-if="mode === 'register'" class="mb-3">
                  <label class="form-label">I am registering as</label>
                  <select v-model="auth.role" class="form-select">
                    <option value="user">Trekker (User)</option>
                    <option value="staff">Staff</option>
                  </select>
                </div>
                <div class="mb-3">
                  <label class="form-label">Password</label>
                  <input v-model=\"auth.password\" type=\"password\" minlength=\"6\" class=\"form-control\" required autocomplete=\"new-password\">
                </div>
                <button class="btn btn-success w-100">{{ mode === 'login' ? 'Login' : 'Create account' }}</button>
              </form>
            </div>
          </div>
        </section>

        <section v-else>
          <div v-if="user.role === 'admin'" class="row g-3 mb-4">
            <div class="col-md-3" v-for="(value, key) in dashboard.stats" :key="key">
              <div class="panel stat p-3">
                <div class="text-muted text-capitalize">{{ key }}</div>
                <div class="display-6">{{ value }}</div>
              </div>
            </div>
          </div>

          <div v-if="user.role === 'admin'" class="row g-4 mb-4">
            <div class="col-lg-8">
              <div class="panel p-3">
                <h2 class="h5">Manage Treks</h2>
                <form class="row g-3" @submit.prevent="saveTrek">
                  <div class="col-md-6"><label class="form-label">Trek Name</label><input v-model="trekForm.name" class="form-control" required></div>
                  <div class="col-md-6"><label class="form-label">Location</label><input v-model="trekForm.location" class="form-control" required></div>
                  <div class="col-md-4"><label class="form-label">Difficulty</label><select v-model="trekForm.difficulty" class="form-select"><option>Easy</option><option>Moderate</option><option>Hard</option></select></div>
                  <div class="col-md-4"><label class="form-label">Duration</label><input v-model.number="trekForm.duration_days" type="number" min="1" class="form-control" required></div>
                  <div class="col-md-4"><label class="form-label">Slots</label><input v-model.number="trekForm.available_slots" type="number" min="0" class="form-control" required></div>
                  <div class="col-md-4"><label class="form-label">Status</label><select v-model="trekForm.status" class="form-select"><option>Pending</option><option>Approved</option><option>Open</option><option>Closed</option><option>Completed</option></select></div>
                  <div class="col-md-4"><label class="form-label">Start Date</label><input v-model="trekForm.start_date" type="date" class="form-control" required></div>
                  <div class="col-md-4"><label class="form-label">End Date</label><input v-model="trekForm.end_date" type="date" class="form-control" required></div>
                  <div class="col-md-6"><label class="form-label">Assigned Staff</label><select v-model="trekForm.assigned_staff_id" class="form-select"><option value="">Unassigned</option><option v-for="staff in staffOptions" :value="staff.id">{{ staff.name }}</option></select></div>
                  <div class="col-md-6"><label class="form-label">Notes</label><input v-model="trekForm.notes" class="form-control"></div>
                  <div class="col-12 d-flex gap-2"><button class="btn btn-success">{{ trekForm.id ? 'Update trek' : 'Create trek' }}</button><button type="button" class="btn btn-outline-secondary" @click="trekForm = emptyTrek()">Clear</button></div>
                </form>
              </div>
            </div>
            <div class="col-lg-4">
              <div class="panel p-3">
                <h2 class="h5">Popular Treks</h2>
                <canvas ref="popularChart" height="230"></canvas>
              </div>
            </div>
          </div>

          <div v-if="user.role === 'admin'" class="row g-4 mb-4">
            <div class="col-lg-5">
              <div class="panel p-3">
                <h2 class="h5">Add Staff</h2>
                <form class="row g-3" @submit.prevent="addStaff">
                  <div class="col-md-6"><input v-model="staffForm.name" class="form-control" placeholder="Name" required></div>
                  <div class="col-md-6"><input v-model="staffForm.email" type="email" class="form-control" placeholder="Email" required></div>
                  <div class="col-md-6"><input v-model="staffForm.password" type="password" minlength="6" class="form-control" placeholder="Password" required></div>
                  <div class="col-md-6"><input v-model="staffForm.contact" class="form-control" placeholder="Contact"></div>
                  <div class="col-12"><button class="btn btn-success">Add staff</button></div>
                </form>
              </div>
            </div>
            <div class="col-lg-7">
              <div class="panel p-3">
                <div class="d-flex gap-2 mb-3">
                  <input v-model="userSearch.q" @input="loadUsers" class="form-control" placeholder="Search users or staff">
                  <select v-model="userSearch.role" @change="loadUsers" class="form-select w-auto"><option value="">All</option><option>user</option><option>staff</option><option>admin</option></select>
                </div>
                <div class="table-responsive">
                  <table class="table table-sm align-middle">
                    <thead><tr><th>Name</th><th>Role</th><th>Status</th><th></th></tr></thead>
                    <tbody>
                      <tr v-for="account in users" :key="account.id">
                        <td><div>{{ account.name }}</div><div class="small text-muted">{{ account.email }}</div></td>
                        <td class="text-capitalize">{{ account.role }}</td>
                        <td><span class="status-dot me-1" :class="'status-' + account.status"></span>{{ account.status }}</td>
                        <td><select class="form-select form-select-sm" v-model="account.status" @change="setUserStatus(account.id, account.status)" :disabled="account.id === user.id"><option>active</option><option>inactive</option><option>blacklisted</option></select></td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>

          <div v-if="user.role === 'staff'" class="panel p-3 mb-4">
            <h2 class="h5">Assigned Treks</h2>
            <div class="row g-3">
              <div class="col-lg-4" v-for="trek in dashboard.assigned" :key="trek.id">
                <div class="border rounded p-3 h-100">
                  <div class="d-flex justify-content-between"><strong>{{ trek.name }}</strong><span class="badge text-bg-light">{{ trek.registered_users }} registered</span></div>
                  <div class="small text-muted">{{ trek.location }} · {{ trek.start_date }}</div>
                  <div class="row g-2 mt-2">
                    <div class="col-6"><input v-model.number="trek.available_slots" type="number" min="0" class="form-control form-control-sm"></div>
                    <div class="col-6"><select v-model="trek.status" class="form-select form-select-sm"><option>Open</option><option>Closed</option><option>Completed</option></select></div>
                    <div class="col-12"><button class="btn btn-success btn-sm w-100" @click="trekForm = trek; saveTrek()">Save</button></div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div v-if="user.role === 'user'" class="row g-4 mb-4">
            <div class="col-lg-4">
              <div class="panel p-3">
                <h2 class="h5">Profile</h2>
                <form @submit.prevent="updateProfile">
                  <label class="form-label">Name</label><input v-model="profileForm.name" class="form-control mb-2" required>
                  <label class="form-label">Contact</label><input v-model="profileForm.contact" class="form-control mb-3">
                  <button class="btn btn-success">Save profile</button>
                </form>
              </div>
            </div>
            <div class="col-lg-8">
              <div class="panel p-3">
                <div class="d-flex justify-content-between align-items-center mb-2">
                  <h2 class="h5 mb-0">Booked Treks</h2>
                  <button class="btn btn-outline-success btn-sm" @click="exportHistory">Export CSV</button>
                </div>
                <div class="table-responsive">
                  <table class="table table-sm">
                    <thead><tr><th>Trek</th><th>Dates</th><th>Status</th><th></th></tr></thead>
                    <tbody>
                      <tr v-for="booking in bookings" :key="booking.id">
                        <td>{{ booking.trek_name }}</td><td>{{ booking.start_date }} to {{ booking.end_date }}</td><td>{{ booking.status }}</td>
                        <td><button v-if="booking.status === 'Booked'" class="btn btn-outline-warning btn-sm" @click="setBookingStatus(booking, 'Cancelled')">Cancel</button></td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>

          <div class="panel p-3">
            <div class="d-flex flex-wrap gap-2 align-items-end mb-3">
              <div><label class="form-label">Search</label><input v-model="filters.q" class="form-control" placeholder="Name or location"></div>
              <div><label class="form-label">Difficulty</label><select v-model="filters.difficulty" class="form-select"><option value="">Any</option><option>Easy</option><option>Moderate</option><option>Hard</option></select></div>
              <div><label class="form-label">Location</label><input v-model="filters.location" class="form-control"></div>
              <div><label class="form-label">Max days</label><input v-model="filters.duration" type="number" min="1" class="form-control"></div>
              <button class="btn btn-success" @click="loadTreks">Apply</button>
            </div>
            <div class="table-responsive">
              <table class="table align-middle">
                <thead><tr><th>Trek</th><th>Difficulty</th><th>Slots</th><th>Dates</th><th>Staff</th><th>Status</th><th></th></tr></thead>
                <tbody>
                  <tr v-for="trek in treks" :key="trek.id">
                    <td><strong>{{ trek.name }}</strong><div class="small text-muted">{{ trek.location }}</div></td>
                    <td>{{ trek.difficulty }}</td>
                    <td>{{ trek.booked_count || 0 }} / {{ trek.available_slots }}</td>
                    <td>{{ trek.start_date }} to {{ trek.end_date }}</td>
                    <td>{{ trek.staff_name || 'Unassigned' }}</td>
                    <td><span class="status-dot me-1" :class="'status-' + trek.status"></span>{{ trek.status }}</td>
                    <td class="text-end">
                      <button v-if="user.role === 'user'" class="btn btn-success btn-sm" @click="book(trek)">Book</button>
                      <button v-if="user.role === 'admin'" class="btn btn-outline-secondary btn-sm me-1" @click="editTrek(trek)">Edit</button>
                      <button v-if="user.role === 'admin'" class="btn btn-outline-danger btn-sm" @click="deleteTrek(trek.id)">Remove</button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div v-if="user.role !== 'user'" class="panel p-3 mt-4">
            <h2 class="h5">Bookings</h2>
            <div class="table-responsive">
              <table class="table table-sm align-middle">
                <thead><tr><th>User</th><th>Trek</th><th>Location</th><th>Status</th><th>Action</th></tr></thead>
                <tbody>
                  <tr v-for="booking in bookings" :key="booking.id">
                    <td>{{ booking.user_name }}<div class="small text-muted">{{ booking.user_email }}</div></td>
                    <td>{{ booking.trek_name }}</td><td>{{ booking.location }}</td><td>{{ booking.status }}</td>
                    <td><select v-model="booking.status" class="form-select form-select-sm" @change="setBookingStatus(booking, booking.status)"><option>Booked</option><option>Cancelled</option><option>Completed</option></select></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </main>
    </div>
  `,
}).mount("#app");
