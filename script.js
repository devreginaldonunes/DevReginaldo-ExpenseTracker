// Application State Management
class ExpenseTrackerApp {
    constructor() {
        this.data = {
            transactions: [],
            categories: [],
            goals: []
        };
        this.charts = {};
        this.currentSection = 'dashboard';
        this.editingItem = null;

        this.initializeApp();
    }

    // Utility: escape HTML to prevent XSS
    escapeHTML(str) {
        if (str === undefined || str === null) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }


    async initializeApp() {
        await this.loadData();
        this.initializeEventListeners();
        this.initializeDefaultCategories();
        this.renderDashboard();

        // Força o carregamento durar no mínimo 2 segundos
        const start = Date.now();
        const minDuration = 2000;

        const elapsed = Date.now() - start;
        const remaining = Math.max(0, minDuration - elapsed);

        setTimeout(() => {
            this.hideLoadingScreen();
        }, remaining);
    }


    // Data Management
    loadData() {
        try {
            const stored = JSON.parse(localStorage.getItem('expenseTrackerData') || '{}');
            this.data = {
                transactions: stored.transactions || [],
                categories: stored.categories || [],
                goals: stored.goals || []
            };
        } catch (error) {
            console.error('Error loading data:', error);
        }
    }

    saveData() {
        try {
            localStorage.setItem('expenseTrackerData', JSON.stringify(this.data));
        } catch (error) {
            console.error('Error saving data:', error);
        }
    }

    initializeDefaultCategories() {
        if (this.data.categories.length === 0) {
            this.data.categories = [
                { id: 1, name: 'Alimentação', color: '#ef4444', icon: 'fas fa-utensils', type: 'expense' },
                { id: 2, name: 'Transporte', color: '#3b82f6', icon: 'fas fa-car', type: 'expense' },
                { id: 3, name: 'Moradia', color: '#8b5cf6', icon: 'fas fa-home', type: 'expense' },
                { id: 4, name: 'Saúde', color: '#10b981', icon: 'fas fa-heart', type: 'expense' },
                { id: 5, name: 'Entretenimento', color: '#f59e0b', icon: 'fas fa-gamepad', type: 'expense' },
                { id: 6, name: 'Salário', color: '#10b981', icon: 'fas fa-money-bill-wave', type: 'income' },
                { id: 7, name: 'Freelance', color: '#06b6d4', icon: 'fas fa-laptop', type: 'income' },
                { id: 8, name: 'Viagens', color: '#eab308', icon: 'fas fa-plane', type: 'expense' },
                { id: 9, name: 'Investimentos', color: '#16a34a', icon: 'fas fa-chart-line', type: 'income' },
                { id: 10, name: 'Presentes', color: '#f43f5e', icon: 'fas fa-gift', type: 'expense' },
                { id: 11, name: 'Impostos', color: '#9333ea', icon: 'fas fa-file-invoice-dollar', type: 'expense' },
            ];

            this.saveData();
        }
    }

    // Event Listeners
    initializeEventListeners() {
        // Navigation
        document.querySelectorAll('.menu-item').forEach(item => {
            item.addEventListener('click', (e) => {
                e.preventDefault();
                const section = item.dataset.section;
                this.navigateToSection(section);
                
                // Update bottom nav active state for consistency
                document.querySelectorAll('.bottom-nav .nav-item').forEach(i => {
                    i.classList.toggle('active', i.dataset.section === section);
                });
            });
        });

        // Mobile menu toggle
        const menuToggle = document.getElementById('mobile-menu-toggle');
        if (menuToggle) {
            menuToggle.addEventListener('click', () => {
                document.getElementById('sidebar').classList.toggle('open');
            });
        }

        // Bottom Navigation
        document.querySelectorAll('.bottom-nav .nav-item').forEach(item => {
            item.addEventListener('click', (e) => {
                e.preventDefault();
                const section = item.dataset.section;
                this.navigateToSection(section);
                
                // Update active state in bottom nav
                document.querySelectorAll('.bottom-nav .nav-item').forEach(i => i.classList.remove('active'));
                item.classList.add('active');
                
                // Also update sidebar active state for consistency
                document.querySelectorAll('.sidebar .menu-item').forEach(i => {
                    i.classList.toggle('active', i.dataset.section === section);
                });
            });
        });

        // FAB Button
        const fabBtn = document.getElementById('fab-add-transaction');
        if (fabBtn) {
            fabBtn.addEventListener('click', () => {
                this.openTransactionModal();
            });
        }

        // Close sidebar when clicking outside on mobile
        document.addEventListener('click', (e) => {
            const sidebar = document.getElementById('sidebar');
            const toggle = document.getElementById('mobile-menu-toggle');

            if (sidebar && toggle && !sidebar.contains(e.target) && !toggle.contains(e.target)) {
                sidebar.classList.remove('open');
            }
        });
        // Transaction Modal
        this.setupTransactionModal();
        this.setupCategoryModal();
        this.setupGoalModal();
        this.setupConfirmationModal();

        // Quick Actions
        document.querySelectorAll('.action-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const action = btn.dataset.action;
                this.handleQuickAction(action);
            });
        });

        // Filters
        this.setupFilters();

        // Chart controls
        this.setupChartControls();

        // Exportar PDF também a partir da aba de Relatórios
        const pdfReportBtn = document.getElementById('export-pdf-report');
        if (pdfReportBtn) {
            pdfReportBtn.addEventListener('click', () => {

                if (typeof app !== 'undefined' && typeof app.handleQuickAction === 'function') {
                    app.handleQuickAction('export-pdf');
                } else if (typeof window.handleQuickAction === 'function') {
                    // fallback if an older global function exists
                    window.handleQuickAction('export-pdf');
                } else {
                    console.warn('export-pdf action: app.handleQuickAction not available.');
                }

            });
        }

        // Exportar Excel na aba de Relatórios
        const excelReportBtn = document.getElementById('export-excel');
        if (excelReportBtn) {
            excelReportBtn.addEventListener('click', () => {
                this.exportReportsToExcel();
            });
        }

        document.querySelectorAll('.view-all-link').forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                this.navigateToSection('transactions');
                const target = document.getElementById('transactions-section');
                if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
            });
        });
    }

    setupTransactionModal() {
        const modal = document.getElementById('transaction-modal');
        const openBtns = document.querySelectorAll('#add-transaction-btn, #add-transaction');
        const closeBtn = document.getElementById('transaction-modal-close');
        const cancelBtn = document.getElementById('transaction-cancel');
        const saveBtn = document.getElementById('transaction-save');
        const form = document.getElementById('transaction-form');

        openBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                this.openTransactionModal();
            });
        });

        [closeBtn, cancelBtn].forEach(btn => {
            btn.addEventListener('click', () => {
                this.closeModal(modal);
            });
        });

        saveBtn.addEventListener('click', () => {
            this.saveTransaction();
        });

        // Set today's date by default
        document.getElementById('transaction-date').valueAsDate = new Date();
    }

    setupCategoryModal() {
        const modal = document.getElementById('category-modal');
        const openBtn = document.getElementById('add-category');
        const closeBtn = document.getElementById('category-modal-close');
        const cancelBtn = document.getElementById('category-cancel');
        const saveBtn = document.getElementById('category-save');

        openBtn.addEventListener('click', () => {
            this.openCategoryModal();
        });

        [closeBtn, cancelBtn].forEach(btn => {
            btn.addEventListener('click', () => {
                this.closeModal(modal);
            });
        });

        saveBtn.addEventListener('click', () => {
            this.saveCategory();
        });
    }

    setupGoalModal() {
        const modal = document.getElementById('goal-modal');
        const openBtn = document.getElementById('add-goal');
        const closeBtn = document.getElementById('goal-modal-close');
        const cancelBtn = document.getElementById('goal-cancel');
        const saveBtn = document.getElementById('goal-save');

        openBtn.addEventListener('click', () => {
            this.openGoalModal();
        });

        [closeBtn, cancelBtn].forEach(btn => {
            btn.addEventListener('click', () => {
                this.closeModal(modal);
            });
        });

        saveBtn.addEventListener('click', () => {
            this.saveGoal();
        });

        // Set today's date for start date
        document.getElementById('goal-start-date').valueAsDate = new Date();
    }

    setupConfirmationModal() {
        const modal = document.getElementById('confirmation-modal');
        const closeBtn = document.getElementById('confirmation-close');
        const cancelBtn = document.getElementById('confirmation-cancel');
        const confirmBtn = document.getElementById('confirmation-confirm');

        [closeBtn, cancelBtn].forEach(btn => {
            btn.addEventListener('click', () => {
                this.closeModal(modal);
            });
        });

        confirmBtn.addEventListener('click', () => {
            if (this.confirmationCallback) {
                this.confirmationCallback();
                this.closeModal(modal);
            }
        });
    }

    setupFilters() {
        const filters = ['period-filter', 'type-filter', 'category-filter', 'search-filter'];

        filters.forEach(filterId => {
            const element = document.getElementById(filterId);
            if (element) {
                element.addEventListener('change', () => {
                    if (this.currentSection === 'transactions') {
                        this.renderTransactions();
                    }
                });
            }
        });

        document.getElementById('clear-filters').addEventListener('click', () => {
            this.clearFilters();
        });
    }

    setupChartControls() {
        document.querySelectorAll('.chart-type-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.chart-type-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.updateTrendChart(btn.dataset.type);
            });
        });

        document.getElementById('category-period').addEventListener('change', () => {
            this.updateCategoryChart();
        });
    }

    // Navigation
    navigateToSection(section) {
        // Update menu
        document.querySelectorAll('.menu-item').forEach(item => {
            item.classList.remove('active');
        });
        document.querySelector(`[data-section="${section}"]`).classList.add('active');

        // Update content
        document.querySelectorAll('.content-section').forEach(sec => {
            sec.classList.remove('active');
        });
        document.getElementById(`${section}-section`).classList.add('active');

        // Update page title
        const titles = {
            dashboard: 'Dashboard',
            transactions: 'Transações',
            categories: 'Categorias',
            reports: 'Relatórios',
            goals: 'Metas'
        };
        document.getElementById('page-title').textContent = titles[section];

        this.currentSection = section;

        // Render section content
        switch (section) {
            case 'dashboard':
                this.renderDashboard();
                break;
            case 'transactions':
                this.renderTransactions();
                break;
            case 'categories':
                this.renderCategories();
                break;
            case 'reports':
                this.renderReports();
                break;
            case 'goals':
                this.renderGoals();
                break;
        }

        // Close mobile menu
        document.getElementById('sidebar').classList.remove('open');
    }

    // Modal Management
    openModal(modal) {
        modal.classList.add('active');
        document.body.style.overflow = 'hidden';
    }

    closeModal(modal) {
        modal.classList.remove('active');
        document.body.style.overflow = '';
        this.editingItem = null;
    }

    openTransactionModal(transaction = null) {
        const modal = document.getElementById('transaction-modal');
        const title = document.getElementById('transaction-modal-title');

        if (transaction) {
            title.textContent = 'Editar Transação';
            this.editingItem = transaction;
            this.populateTransactionForm(transaction);
        } else {
            title.textContent = 'Nova Transação';
            this.editingItem = null;
            this.clearTransactionForm();
        }

        this.updateCategoryOptions();
        this.openModal(modal);
    }

    openCategoryModal(category = null) {
        const modal = document.getElementById('category-modal');
        const title = document.getElementById('category-modal-title');

        if (category) {
            title.textContent = 'Editar Categoria';
            this.editingItem = category;
            this.populateCategoryForm(category);
        } else {
            title.textContent = 'Nova Categoria';
            this.editingItem = null;
            this.clearCategoryForm();
        }

        this.openModal(modal);
    }

    openGoalModal(goal = null) {
        const modal = document.getElementById('goal-modal');
        const title = document.getElementById('goal-modal-title');

        if (goal) {
            title.textContent = 'Editar Meta';
            this.editingItem = goal;
            this.populateGoalForm(goal);
        } else {
            title.textContent = 'Nova Meta';
            this.editingItem = null;
            this.clearGoalForm();
        }

        this.updateGoalCategoryOptions();
        this.openModal(modal);
    }

    // Form Management
    populateTransactionForm(transaction) {
        document.getElementById('transaction-type').value = transaction.type;
        document.getElementById('transaction-date').value = transaction.date;
        document.getElementById('transaction-description').value = transaction.description;
        document.getElementById('transaction-category').value = transaction.categoryId;
        document.getElementById('transaction-amount').value = transaction.amount;
        document.getElementById('transaction-notes').value = transaction.notes || '';
    }

    clearTransactionForm() {
        document.getElementById('transaction-form').reset();
        document.getElementById('transaction-date').valueAsDate = new Date();
    }

    populateCategoryForm(category) {
        document.getElementById('category-name').value = category.name;
        document.getElementById('category-color').value = category.color;
        document.getElementById('category-icon').value = category.icon;
        document.getElementById('category-type').value = category.type;
    }

    clearCategoryForm() {
        document.getElementById('category-form').reset();
        document.getElementById('category-color').value = '#2563eb';
    }

    populateGoalForm(goal) {
        document.getElementById('goal-name').value = goal.name;
        document.getElementById('goal-target').value = goal.target;
        document.getElementById('goal-current').value = goal.current;
        document.getElementById('goal-start-date').value = goal.startDate;
        document.getElementById('goal-end-date').value = goal.endDate;
        document.getElementById('goal-category').value = goal.categoryId || '';
        document.getElementById('goal-description').value = goal.description || '';
    }

    clearGoalForm() {
        document.getElementById('goal-form').reset();
        document.getElementById('goal-start-date').valueAsDate = new Date();
        document.getElementById('goal-current').value = '0';
    }

    updateCategoryOptions() {
        const select = document.getElementById('transaction-category');
        const type = document.getElementById('transaction-type').value;

        select.innerHTML = '<option value="">Selecione</option>';

        this.data.categories
            .filter(cat => cat.type === type || cat.type === 'both')
            .forEach(category => {
                const option = document.createElement('option');
                option.value = category.id;
                option.textContent = category.name;
                select.appendChild(option);
            });
    }

    updateGoalCategoryOptions() {
        const select = document.getElementById('goal-category');
        select.innerHTML = '<option value="">Selecione uma categoria (opcional)</option>';

        this.data.categories.forEach(category => {
            const option = document.createElement('option');
            option.value = category.id;
            option.textContent = category.name;
            select.appendChild(option);
        });
    }

    // Transaction type change handler
    updateCategoryOptionsOnTypeChange() {
        document.getElementById('transaction-type').addEventListener('change', () => {
            this.updateCategoryOptions();
        });
    }

    // Data Operations
    saveTransaction() {
        const form = document.getElementById('transaction-form');
        if (!form.checkValidity()) {
            form.reportValidity();
            return;
        }

        const transactionData = {
            id: this.editingItem ? this.editingItem.id : Date.now(),
            type: document.getElementById('transaction-type').value,
            date: document.getElementById('transaction-date').value,
            description: document.getElementById('transaction-description').value,
            categoryId: parseInt(document.getElementById('transaction-category').value),
            amount: parseFloat(document.getElementById('transaction-amount').value),
            notes: document.getElementById('transaction-notes').value,
            createdAt: this.editingItem ? this.editingItem.createdAt : new Date().toISOString()
        };

        if (this.editingItem) {
            const index = this.data.transactions.findIndex(t => t.id === this.editingItem.id);
            this.data.transactions[index] = transactionData;
            this.showToast('success', 'Sucesso', 'Transação atualizada com sucesso!');
        } else {
            this.data.transactions.unshift(transactionData);
            this.showToast('success', 'Sucesso', 'Transação adicionada com sucesso!');
        }

        this.saveData();
        this.closeModal(document.getElementById('transaction-modal'));
        this.renderCurrentSection();
    }

    saveCategory() {
        const form = document.getElementById('category-form');
        if (!form.checkValidity()) {
            form.reportValidity();
            return;
        }

        const categoryData = {
            id: this.editingItem ? this.editingItem.id : Date.now(),
            name: document.getElementById('category-name').value,
            color: document.getElementById('category-color').value,
            icon: document.getElementById('category-icon').value,
            type: document.getElementById('category-type').value,
            createdAt: this.editingItem ? this.editingItem.createdAt : new Date().toISOString()
        };

        if (this.editingItem) {
            const index = this.data.categories.findIndex(c => c.id === this.editingItem.id);
            this.data.categories[index] = categoryData;
            this.showToast('success', 'Sucesso', 'Categoria atualizada com sucesso!');
        } else {
            this.data.categories.push(categoryData);
            this.showToast('success', 'Sucesso', 'Categoria adicionada com sucesso!');
        }

        this.saveData();
        this.closeModal(document.getElementById('category-modal'));
        this.renderCurrentSection();
    }

    saveGoal() {
        const form = document.getElementById('goal-form');
        if (!form.checkValidity()) {
            form.reportValidity();
            return;
        }

        const goalData = {
            id: this.editingItem ? this.editingItem.id : Date.now(),
            name: document.getElementById('goal-name').value,
            target: parseFloat(document.getElementById('goal-target').value),
            current: parseFloat(document.getElementById('goal-current').value),
            startDate: document.getElementById('goal-start-date').value,
            endDate: document.getElementById('goal-end-date').value,
            categoryId: document.getElementById('goal-category').value ?
                parseInt(document.getElementById('goal-category').value) : null,
            description: document.getElementById('goal-description').value,
            createdAt: this.editingItem ? this.editingItem.createdAt : new Date().toISOString()
        };

        if (this.editingItem) {
            const index = this.data.goals.findIndex(g => g.id === this.editingItem.id);
            this.data.goals[index] = goalData;
            this.showToast('success', 'Sucesso', 'Meta atualizada com sucesso!');
        } else {
            this.data.goals.push(goalData);
            this.showToast('success', 'Sucesso', 'Meta adicionada com sucesso!');
        }

        this.saveData();
        this.closeModal(document.getElementById('goal-modal'));
        this.renderCurrentSection();
    }

    deleteTransaction(id) {
        this.showConfirmation(
            'Excluir Transação',
            'Tem certeza que deseja excluir esta transação?',
            () => {
                this.data.transactions = this.data.transactions.filter(t => t.id !== id);
                this.saveData();
                this.renderCurrentSection();
                this.showToast('success', 'Sucesso', 'Transação excluída com sucesso!');
            }
        );
    }

    deleteCategory(id) {
        const hasTransactions = this.data.transactions.some(t => t.categoryId === id);

        if (hasTransactions) {
            this.showToast('warning', 'Atenção', 'Não é possível excluir categoria com transações associadas.');
            return;
        }

        this.showConfirmation(
            'Excluir Categoria',
            'Tem certeza que deseja excluir esta categoria?',
            () => {
                this.data.categories = this.data.categories.filter(c => c.id !== id);
                this.saveData();
                this.renderCurrentSection();
                this.showToast('success', 'Sucesso', 'Categoria excluída com sucesso!');
            }
        );
    }

    deleteGoal(id) {
        this.showConfirmation(
            'Excluir Meta',
            'Tem certeza que deseja excluir esta meta?',
            () => {
                this.data.goals = this.data.goals.filter(g => g.id !== id);
                this.saveData();
                this.renderCurrentSection();
                this.showToast('success', 'Sucesso', 'Meta excluída com sucesso!');
            }
        );
    }

    // Confirmation Dialog
    showConfirmation(title, message, callback) {
        document.getElementById('confirmation-title').textContent = title;
        document.getElementById('confirmation-message').textContent = message;
        this.confirmationCallback = callback;
        this.openModal(document.getElementById('confirmation-modal'));
    }

    // Render Methods
    renderCurrentSection() {
        switch (this.currentSection) {
            case 'dashboard':
                this.renderDashboard();
                break;
            case 'transactions':
                this.renderTransactions();
                break;
            case 'categories':
                this.renderCategories();
                break;
            case 'reports':
                this.renderReports();
                break;
            case 'goals':
                this.renderGoals();
                break;
        }
    }

    renderDashboard() {
        this.updateSummaryCards();
        this.renderRecentTransactions();
        this.renderCharts();
    }

    updateSummaryCards() {
        const income = this.data.transactions
            .filter(t => t.type === 'income')
            .reduce((sum, t) => sum + t.amount, 0);

        const expenses = this.data.transactions
            .filter(t => t.type === 'expense')
            .reduce((sum, t) => sum + t.amount, 0);

        const balance = income - expenses;

        document.getElementById('total-income').textContent = this.formatCurrency(income);
        document.getElementById('total-expenses').textContent = this.formatCurrency(expenses);
        document.getElementById('current-balance').textContent = this.formatCurrency(balance);
    }

    renderRecentTransactions() {
        const container = document.getElementById('recent-transactions-list');
        const recentTransactions = this.data.transactions
            .sort((a, b) => new Date(b.date) - new Date(a.date))
            .slice(0, 5);

        if (recentTransactions.length === 0) {
            container.innerHTML = '<p class="text-center text-secondary">Nenhuma transação encontrada</p>';
            return;
        }

        container.innerHTML = recentTransactions.map(transaction => {
            const category = this.data.categories.find(c => c.id === transaction.categoryId);
            return `
                        <div class="transaction-item">
                            <div class="transaction-info">
                                <div class="transaction-icon ${transaction.type}">
                                    <i class="${category ? category.icon : 'fas fa-circle'}"></i>
                                </div>
                                <div class="transaction-details">
                                    <h4>${this.escapeHTML(transaction.description)}</h4>
                                    <p>${this.formatDate(transaction.date)} • ${category ? category.name : 'Sem categoria'}</p>
                                </div>
                            </div>
                            <div class="transaction-amount ${transaction.type}">
                                ${transaction.type === 'income' ? '+' : '-'}${this.formatCurrency(transaction.amount)}
                            </div>
                        </div>
                    `;
        }).join('');
    }

    renderTransactions() {
        this.updateCategoryFilterOptions();
        const tbody = document.getElementById('transactions-tbody');
        const filteredTransactions = this.getFilteredTransactions();

        if (filteredTransactions.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" class="text-center">Nenhuma transação encontrada</td></tr>';
            return;
        }

        tbody.innerHTML = filteredTransactions.map(transaction => {
            const category = this.data.categories.find(c => c.id === transaction.categoryId);
            return `
                        <tr>
                            <td data-label="Data">${this.formatDate(transaction.date)}</td>
                            <td data-label="Descrição">${this.escapeHTML(transaction.description)}</td>
                            <td data-label="Categoria">${category ? category.name : 'Sem categoria'}</td>
                            <td data-label="Tipo"><span class="type-badge ${transaction.type}">${transaction.type === 'income' ? 'Receita' : 'Despesa'}</span></td>
                            <td data-label="Valor" class="text-${transaction.type === 'income' ? 'success' : 'danger'}">${this.formatCurrency(transaction.amount)}</td>
                            <td>
                                <div class="action-buttons">
                                    <button class="action-btn-small edit" onclick="app.openTransactionModal(${JSON.stringify(transaction).replace(/"/g, '&quot;')})">
                                        <i class="fas fa-edit"></i>
                                    </button>
                                    <button class="action-btn-small delete" onclick="app.deleteTransaction(${transaction.id})">
                                        <i class="fas fa-trash"></i>
                                    </button>
                                </div>
                            </td>
                        </tr>
                    `;
        }).join('');
    }

    renderCategories() {
        const container = document.getElementById('categories-grid');

        if (this.data.categories.length === 0) {
            container.innerHTML = '<p class="text-center text-secondary">Nenhuma categoria encontrada</p>';
            return;
        }

        container.innerHTML = this.data.categories.map(category => {
            const transactionCount = this.data.transactions.filter(t => t.categoryId === category.id).length;
            const totalAmount = this.data.transactions
                .filter(t => t.categoryId === category.id)
                .reduce((sum, t) => sum + t.amount, 0);

            return `
                        <div class="category-card" style="border-left-color: ${category.color}">
                            <div class="category-header">
                                <div class="category-info">
                                    <div class="category-icon" style="background-color: ${category.color}">
                                        <i class="${category.icon}"></i>
                                    </div>
                                    <div class="category-details">
                                        <h4>${this.escapeHTML(category.name)}</h4>
                                        <p>${category.type === 'income' ? 'Receita' : category.type === 'expense' ? 'Despesa' : 'Ambos'}</p>
                                    </div>
                                </div>
                                <div class="action-buttons">
                                    <button class="action-btn-small edit" onclick="app.openCategoryModal(${JSON.stringify(category).replace(/"/g, '&quot;')})">
                                        <i class="fas fa-edit"></i>
                                    </button>
                                    <button class="action-btn-small delete" onclick="app.deleteCategory(${category.id})">
                                        <i class="fas fa-trash"></i>
                                    </button>
                                </div>
                            </div>
                            <div class="category-stats">
                                <div class="category-amount">${this.formatCurrency(totalAmount)}</div>
                                <div class="category-count">${transactionCount} transações</div>
                            </div>
                        </div>
                    `;
        }).join('');
    }

    renderGoals() {
        const container = document.getElementById('goals-grid');

        if (this.data.goals.length === 0) {
            container.innerHTML = '<p class="text-center text-secondary">Nenhuma meta encontrada</p>';
            return;
        }

        container.innerHTML = this.data.goals.map(goal => {
            const progress = (goal.current / goal.target) * 100;
            const category = goal.categoryId ? this.data.categories.find(c => c.id === goal.categoryId) : null;

            return `
                        <div class="goal-card">
                            <div class="goal-header">
                                <div class="goal-info">
                                    <h4>${this.escapeHTML(goal.name)}</h4>
                                    <p>${category ? category.name : 'Geral'}</p>
                                </div>
                                <div class="action-buttons">
                                    <button class="action-btn-small edit" onclick="app.openGoalModal(${JSON.stringify(goal).replace(/"/g, '&quot;')})">
                                        <i class="fas fa-edit"></i>
                                    </button>
                                    <button class="action-btn-small delete" onclick="app.deleteGoal(${goal.id})">
                                        <i class="fas fa-trash"></i>
                                    </button>
                                </div>
                            </div>
                            <div class="goal-progress">
                                <div class="progress-header">
                                    <div class="progress-amount">${this.formatCurrency(goal.current)}</div>
                                    <div class="progress-target">de ${this.formatCurrency(goal.target)}</div>
                                </div>
                                <div class="progress-bar">
                                    <div class="progress-fill" style="width: ${Math.min(progress, 100)}%"></div>
                                </div>
                            </div>
                            <div class="goal-footer">
                                <div class="goal-dates">
                                    ${this.formatDate(goal.startDate)} - ${this.formatDate(goal.endDate)}
                                </div>
                                <div class="goal-percentage">${progress.toFixed(1)}%</div>
                            </div>
                        </div>
                    `;
        }).join('');
    }

    renderReports() {
        const container = document.getElementById('reports-grid');

        // Calculate report data
        const currentMonth = new Date();
        const lastMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1);

        const currentMonthTransactions = this.data.transactions.filter(t => {
            const transactionDate = new Date(t.date);
            return transactionDate.getMonth() === currentMonth.getMonth() &&
                transactionDate.getFullYear() === currentMonth.getFullYear();
        });

        const lastMonthTransactions = this.data.transactions.filter(t => {
            const transactionDate = new Date(t.date);
            return transactionDate.getMonth() === lastMonth.getMonth() &&
                transactionDate.getFullYear() === lastMonth.getFullYear();
        });

        const currentIncome = currentMonthTransactions
            .filter(t => t.type === 'income')
            .reduce((sum, t) => sum + t.amount, 0);

        const currentExpenses = currentMonthTransactions
            .filter(t => t.type === 'expense')
            .reduce((sum, t) => sum + t.amount, 0);

        const lastIncome = lastMonthTransactions
            .filter(t => t.type === 'income')
            .reduce((sum, t) => sum + t.amount, 0);

        const lastExpenses = lastMonthTransactions
            .filter(t => t.type === 'expense')
            .reduce((sum, t) => sum + t.amount, 0);

        container.innerHTML = `
                    <div class="report-summary">
                        <div class="report-card">
                            <div class="report-card-icon" style="background: var(--success-color)">
                                <i class="fas fa-arrow-up"></i>
                            </div>
                            <h4>Receitas do Mês</h4>
                            <div class="amount">${this.formatCurrency(currentIncome)}</div>
                        </div>
                        <div class="report-card">
                            <div class="report-card-icon" style="background: var(--danger-color)">
                                <i class="fas fa-arrow-down"></i>
                            </div>
                            <h4>Despesas do Mês</h4>
                            <div class="amount">${this.formatCurrency(currentExpenses)}</div>
                        </div>
                        <div class="report-card">
                            <div class="report-card-icon" style="background: var(--info-color)">
                                <i class="fas fa-chart-line"></i>
                            </div>
                            <h4>Economia do Mês</h4>
                            <div class="amount">${this.formatCurrency(currentIncome - currentExpenses)}</div>
                        </div>
                        <div class="report-card">
                            <div class="report-card-icon" style="background: var(--warning-color)">
                                <i class="fas fa-percentage"></i>
                            </div>
                            <h4>Taxa de Poupança</h4>
                            <div class="amount">${currentIncome > 0 ? (((currentIncome - currentExpenses) / currentIncome) * 100).toFixed(1) : 0}%</div>
                        </div>
                    </div>
                    
                    <div class="chart-card">
                        <div class="chart-header">
                            <h3>Análise Comparativa (Últimos 2 Meses)</h3>
                        </div>
                        <div class="chart-container">
                            <canvas id="comparison-chart"></canvas>
                        </div>
                    </div>
                `;

        // Render comparison chart
        setTimeout(() => this.renderComparisonChart(currentIncome, currentExpenses, lastIncome, lastExpenses), 100);
    }

    // Chart Management
    renderCharts() {
        setTimeout(() => {
            this.renderCategoryChart();
            this.renderTrendChart();
        }, 100);
    }

    renderCategoryChart() {
        const canvas = document.getElementById('category-chart');
        if (!canvas) return;

        const ctx = canvas.getContext('2d');

        // Destroy existing chart
        if (this.charts.categoryChart) {
            this.charts.categoryChart.destroy();
        }

        const expenses = this.data.transactions.filter(t => t.type === 'expense');
        const categoryTotals = {};

        expenses.forEach(transaction => {
            const category = this.data.categories.find(c => c.id === transaction.categoryId);
            const categoryName = category ? category.name : 'Outros';
            categoryTotals[categoryName] = (categoryTotals[categoryName] || 0) + transaction.amount;
        });

        const labels = Object.keys(categoryTotals);
        const data = Object.values(categoryTotals);
        const colors = labels.map((_, index) => {
            const category = this.data.categories.find(c => c.name === labels[index]);
            return category ? category.color : `hsl(${index * 40}, 70%, 50%)`;
        });

        this.charts.categoryChart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: labels,
                datasets: [{
                    data: data,
                    backgroundColor: colors,
                    borderWidth: 2,
                    borderColor: '#ffffff'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            padding: 20,
                            usePointStyle: true
                        }
                    },
                    tooltip: {
                        callbacks: {
                            label: (context) => {
                                const value = this.formatCurrency(context.raw);
                                const percentage = ((context.raw / data.reduce((a, b) => a + b, 0)) * 100).toFixed(1);
                                return `${context.label}: ${value} (${percentage}%)`;
                            }
                        }
                    }
                }
            }
        });
    }

    renderTrendChart(type = 'line') {
        const canvas = document.getElementById('trend-chart');
        if (!canvas) return;

        const ctx = canvas.getContext('2d');

        // Destroy existing chart
        if (this.charts.trendChart) {
            this.charts.trendChart.destroy();
        }

        // Get last 6 months data
        const monthlyData = this.getMonthlyData();

        this.charts.trendChart = new Chart(ctx, {
            type: type,
            data: {
                labels: monthlyData.labels,
                datasets: [
                    {
                        label: 'Receitas',
                        data: monthlyData.income,
                        borderColor: '#10b981',
                        backgroundColor: 'rgba(16, 185, 129, 0.1)',
                        tension: 0.4,
                        fill: type === 'line'
                    },
                    {
                        label: 'Despesas',
                        data: monthlyData.expenses,
                        borderColor: '#ef4444',
                        backgroundColor: 'rgba(239, 68, 68, 0.1)',
                        tension: 0.4,
                        fill: type === 'line'
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: {
                    intersect: false,
                    mode: 'index'
                },
                plugins: {
                    legend: {
                        position: 'top',
                        labels: {
                            usePointStyle: true,
                            padding: 20
                        }
                    },
                    tooltip: {
                        callbacks: {
                            label: (context) => {
                                return `${context.dataset.label}: ${this.formatCurrency(context.raw)}`;
                            }
                        }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            callback: (value) => this.formatCurrency(value)
                        }
                    }
                }
            }
        });
    }

    renderComparisonChart(currentIncome, currentExpenses, lastIncome, lastExpenses) {
        const canvas = document.getElementById('comparison-chart');
        if (!canvas) return;

        const ctx = canvas.getContext('2d');

        new Chart(ctx, {
            type: 'bar',
            data: {
                labels: ['Mês Anterior', 'Mês Atual'],
                datasets: [
                    {
                        label: 'Receitas',
                        data: [lastIncome, currentIncome],
                        backgroundColor: '#10b981',
                        borderRadius: 4
                    },
                    {
                        label: 'Despesas',
                        data: [lastExpenses, currentExpenses],
                        backgroundColor: '#ef4444',
                        borderRadius: 4
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'top'
                    },
                    tooltip: {
                        callbacks: {
                            label: (context) => {
                                return `${context.dataset.label}: ${this.formatCurrency(context.raw)}`;
                            }
                        }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            callback: (value) => this.formatCurrency(value)
                        }
                    }
                }
            }
        });
    }

    updateCategoryChart() {
        this.renderCategoryChart();
    }

    updateTrendChart(type) {
        this.renderTrendChart(type);
    }

    // Data Helpers
    getMonthlyData() {
        const months = [];
        const income = [];
        const expenses = [];

        for (let i = 5; i >= 0; i--) {
            const date = new Date();
            date.setMonth(date.getMonth() - i);

            const monthName = date.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' });
            months.push(monthName);

            const monthTransactions = this.data.transactions.filter(t => {
                const transactionDate = new Date(t.date);
                return transactionDate.getMonth() === date.getMonth() &&
                    transactionDate.getFullYear() === date.getFullYear();
            });

            const monthIncome = monthTransactions
                .filter(t => t.type === 'income')
                .reduce((sum, t) => sum + t.amount, 0);

            const monthExpenses = monthTransactions
                .filter(t => t.type === 'expense')
                .reduce((sum, t) => sum + t.amount, 0);

            income.push(monthIncome);
            expenses.push(monthExpenses);
        }

        return { labels: months, income, expenses };
    }

    getFilteredTransactions() {
        let transactions = [...this.data.transactions];

        // Period filter
        const period = document.getElementById('period-filter').value;
        if (period !== 'all') {
            const now = new Date();
            let startDate;

            switch (period) {
                case 'today':
                    startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
                    break;
                case 'week':
                    startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7);
                    break;
                case 'month':
                    startDate = new Date(now.getFullYear(), now.getMonth(), 1);
                    break;
                case 'year':
                    startDate = new Date(now.getFullYear(), 0, 1);
                    break;
            }

            transactions = transactions.filter(t => new Date(t.date) >= startDate);
        }

        // Type filter
        const type = document.getElementById('type-filter').value;
        if (type !== 'all') {
            transactions = transactions.filter(t => t.type === type);
        }

        // Category filter
        const category = document.getElementById('category-filter').value;
        if (category !== 'all') {
            transactions = transactions.filter(t => t.categoryId === parseInt(category));
        }

        // Search filter
        const search = document.getElementById('search-filter').value.toLowerCase();
        if (search) {
            transactions = transactions.filter(t =>
                t.description.toLowerCase().includes(search) ||
                (t.notes && t.notes.toLowerCase().includes(search))
            );
        }

        return transactions.sort((a, b) => new Date(b.date) - new Date(a.date));
    }

    updateCategoryFilterOptions() {
        const select = document.getElementById('category-filter');
        select.innerHTML = '<option value="all">Todas</option>';

        this.data.categories.forEach(category => {
            const option = document.createElement('option');
            option.value = category.id;
            option.textContent = category.name;
            select.appendChild(option);
        });
    }

    clearFilters() {
        document.getElementById('period-filter').value = 'all';
        document.getElementById('type-filter').value = 'all';
        document.getElementById('category-filter').value = 'all';
        document.getElementById('search-filter').value = '';
        this.renderTransactions();
    }

    // Quick Actions
    handleQuickAction(action) {
        switch (action) {
            case 'add-income':
                this.openTransactionModal();
                document.getElementById('transaction-type').value = 'income';
                this.updateCategoryOptions();
                break;
            case 'add-expense':
                this.openTransactionModal();
                document.getElementById('transaction-type').value = 'expense';
                this.updateCategoryOptions();
                break;
            case 'export-pdf':
                this.exportPDFReport();
                break;
            case 'share-whatsapp':
                this.shareToWhatsApp();
                break;
        }
    }


    // ==== EXPORTAÇÃO PDF ====
   async exportPDFReport() {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF("p", "pt", "a4");
    const today = new Date().toLocaleDateString("pt-BR");
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();

    // ==== CABEÇALHO ====
    doc.setFillColor(30, 64, 175); // azul escuro
    doc.rect(0, 0, pageWidth, 60, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(22);
    doc.text("Relatório Financeiro", 40, 38);
    doc.setFontSize(12);
    doc.text(`Gerado em ${today}`, pageWidth - 140, 38);

    // ==== RESUMO FINANCEIRO EM CARDS ====
    const income = this.data.transactions.filter(t => t.type === 'income')
        .reduce((sum, t) => sum + t.amount, 0);
    const expenses = this.data.transactions.filter(t => t.type === 'expense')
        .reduce((sum, t) => sum + t.amount, 0);
    const balance = income - expenses;

    const summaryData = [
        { label: "Receitas", value: this.formatCurrency(income), color: [34, 197, 94] },
        { label: "Despesas", value: this.formatCurrency(expenses), color: [239, 68, 68] },
        { label: "Saldo", value: this.formatCurrency(balance), color: [59, 130, 246] }
    ];

    let x = 40;
    summaryData.forEach(item => {
        doc.setFillColor(...item.color);
        doc.roundedRect(x, 80, 160, 70, 8, 8, "F");
        doc.setTextColor(255, 255, 255);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(12);
        doc.text(item.label, x + 15, 105);
        doc.setFontSize(16);
        doc.text(item.value, x + 15, 135);
        x += 180;
    });

    // ==== TRANSACOES ====
    const transactionRows = this.data.transactions.map(t => {
        const category = this.data.categories.find(c => c.id === t.categoryId);
        return [
            this.formatDate(t.date),
            t.description,
            category ? category.name : "Sem categoria",
            t.type === "income" ? "Receita" : "Despesa",
            this.formatCurrency(t.amount)
        ];
    });

    doc.setTextColor(0, 0, 0);
    doc.setFontSize(16);
    doc.text("Transações", 40, 180);

    if (transactionRows.length > 0) {
        doc.autoTable({
            head: [["Data", "Descrição", "Categoria", "Tipo", "Valor"]],
            body: transactionRows,
            startY: 200,
            theme: "striped",
            headStyles: { fillColor: [30, 64, 175], textColor: [255, 255, 255], fontSize: 11 },
            styles: { fontSize: 10, cellPadding: 4 },
            alternateRowStyles: { fillColor: [245, 245, 245] },
            margin: { left: 40, right: 40 },
        });
    } else {
        doc.setFontSize(12);
        doc.text("Nenhuma transação registrada.", 40, 200);
    }

    // ==== RODAPÉ ====
    const pageCount = doc.internal.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i);
        doc.setFontSize(9);
        doc.setTextColor(120, 120, 120);
        doc.text("ExpenseTracker • Relatório Gerado Automaticamente", 40, pageHeight - 20);
        doc.text(`Página ${i} de ${pageCount}`, pageWidth - 100, pageHeight - 20);
    }

    doc.save(`Relatorio_Financeiro_${today}.pdf`);
}


// Exporta os relatórios para Excel
    exportReportsToExcel() {
        
        const rows = [
            ["Data", "Descrição", "Categoria", "Tipo", "Valor"]
        ];

        this.data.transactions.forEach(t => {
            const category = this.data.categories.find(c => c.id === t.categoryId);
            rows.push([
                this.formatDate(t.date),
                t.description,
                category ? category.name : "Sem categoria",
                t.type === "income" ? "Receita" : "Despesa",
                this.formatCurrency(t.amount)
            ]);
        });

        // Converte para CSV (Excel abre direto)
        let csvContent = rows.map(e => e.join(";")).join("\n");

        // Cria e baixa o arquivo
        const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = "relatorio_financeiro.csv";
        link.click();
    }


    // Compartilhar no WhatsApp
    shareToWhatsApp() {
    const income = this.data.transactions
        .filter(t => t.type === 'income')
        .reduce((sum, t) => sum + t.amount, 0);

    const expenses = this.data.transactions
        .filter(t => t.type === 'expense')
        .reduce((sum, t) => sum + t.amount, 0);

    const balance = income - expenses;

    // Resumo
    let message = `💰 *Meu Relatório Financeiro*\n\n` +
        `✅ Receitas: ${this.formatCurrency(income)}\n` +
        `❌ Despesas: ${this.formatCurrency(expenses)}\n` +
        `💵 Saldo: ${this.formatCurrency(balance)}\n\n`;

    // Lista detalhada de transações
    if (this.data.transactions.length > 0) {
        message += `📝 *Transações Detalhadas:*\n`;
        this.data.transactions.forEach(t => {
            const category = this.data.categories.find(c => c.id === t.categoryId);
            const emoji = t.type === "income" ? "🔹" : "🔸";
            message += `\n${emoji} ${this.formatDate(t.date)} | ${t.description} | ${category ? category.name : "Sem categoria"} | ${this.formatCurrency(t.amount)}`;
        });
    } else {
        message += "Nenhuma transação registrada.\n";
    }

    message += `\n\n📊 Gerado pelo ExpenseTracker`;

    // Codificação ultra-segura para evitar interrogações
    const encodedMessage = encodeURIComponent(message);
    const whatsappUrl = `https://api.whatsapp.com/send?text=${encodedMessage}`;

    window.open(whatsappUrl, '_blank');
}


    // Toast Notifications
    showToast(type, title, message) {
        const container = document.getElementById('toast-container');
        const toast = document.createElement('div');

        const icons = {
            success: 'fas fa-check-circle',
            error: 'fas fa-exclamation-circle',
            warning: 'fas fa-exclamation-triangle',
            info: 'fas fa-info-circle'
        };

        toast.className = `toast ${type}`;
        toast.innerHTML = `
                    <div class="toast-icon">
                        <i class="${icons[type]}"></i>
                    </div>
                    <div class="toast-content">
                        <div class="toast-title">${title}</div>
                        <div class="toast-message">${message}</div>
                    </div>
                    <button class="toast-close">
                        <i class="fas fa-times"></i>
                    </button>
                `;

        toast.querySelector('.toast-close').addEventListener('click', () => {
            this.removeToast(toast);
        });

        container.appendChild(toast);

        // Auto remove after 3 seconds
        setTimeout(() => {
            this.removeToast(toast);
        }, 3000);
    }

    removeToast(toast) {
        toast.classList.add('removing');
        setTimeout(() => {
            if (toast.parentNode) {
                toast.parentNode.removeChild(toast);
            }
        }, 300);
    }

    // Utility Functions
    formatCurrency(amount) {
        return new Intl.NumberFormat('pt-BR', {
            style: 'currency',
            currency: 'BRL'
        }).format(amount);
    }

    formatDate(dateString) {
        return new Date(dateString).toLocaleDateString('pt-BR');
    }

    hideLoadingScreen() {
        const loadingScreen = document.getElementById('loading-screen');
        loadingScreen.classList.add('hidden');

        setTimeout(() => {
            loadingScreen.style.display = 'none';
        }, 500);
    }

    // Initialize type change handler after DOM is ready
    initializeTypeChangeHandler() {
        document.getElementById('transaction-type').addEventListener('change', () => {
            this.updateCategoryOptions();
        });
    }
}

// Initialize the application
let app;

document.addEventListener('DOMContentLoaded', () => {
    app = new ExpenseTrackerApp();

    // Initialize type change handler
    setTimeout(() => {
        app.initializeTypeChangeHandler();
    }, 100);

    // Handle modal clicks outside content
    document.querySelectorAll('.modal').forEach(modal => {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                app.closeModal(modal);
            }
        });
    });

    // Handle escape key
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            const activeModal = document.querySelector('.modal.active');
            if (activeModal) {
                app.closeModal(activeModal);
            }
        }
    });
});

