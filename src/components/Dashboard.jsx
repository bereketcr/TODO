import React, { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import { 
  Plus, Check, Trash2, Edit3, LogOut, LayoutGrid, List, 
  Calendar, ShieldAlert, Sparkles, Filter, ChevronDown, 
  ChevronUp, Grid, Bookmark, Tag, AlertTriangle
} from 'lucide-react';

export default function Dashboard({ user, theme, setTheme }) {
  const [todos, setTodos] = useState(() => {
    try {
      const cached = localStorage.getItem('sketchtodo-cache');
      return cached ? JSON.parse(cached) : [];
    } catch (e) {
      return [];
    }
  });
  const [loading, setLoading] = useState(() => {
    return !localStorage.getItem('sketchtodo-cache');
  });
  const [alert, setAlert] = useState(null);
  const [confirmModal, setConfirmModal] = useState({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: null
  });

  // Helper to update both state and localStorage
  const saveTodos = (updatedList) => {
    setTodos(updatedList);
    localStorage.setItem('sketchtodo-cache', JSON.stringify(updatedList));
  };
  
  // Filtering & Sorting State
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // all, active, completed
  const [priorityFilter, setPriorityFilter] = useState('all'); // all, low, medium, high
  const [categoryFilter, setCategoryFilter] = useState('all'); // all, or category name
  const [sortBy, setSortBy] = useState('created_desc'); // created_desc, due_asc, priority_desc
  const [viewMode, setViewMode] = useState('grid'); // grid, list

  // Modals & Forms State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingTodo, setEditingTodo] = useState(null);

  // Todo Form Data
  const defaultFormData = {
    title: '',
    description: '',
    priority: 'medium',
    category: 'General',
    customCategory: '',
    due_date: '',
    color: 'note-yellow',
    subtasks: []
  };
  const [formData, setFormData] = useState(defaultFormData);
  const [subtaskInput, setSubtaskInput] = useState('');

  // Dropdown list of categories
  const [categories, setCategories] = useState(['General', 'Work', 'Personal', 'Shopping', 'Health', 'Ideas']);

  // Load Todos on Mount
  useEffect(() => {
    fetchTodos();
  }, []);

  // Sync custom categories from fetched todos
  useEffect(() => {
    if (todos.length > 0) {
      const dbCategories = [...new Set(todos.map(t => t.category))];
      setCategories(prev => {
        const combined = new Set([...prev, ...dbCategories]);
        return Array.from(combined);
      });
    }
  }, [todos]);

  const handleAlert = (type, message) => {
    setAlert({ type, message });
    setTimeout(() => setAlert(null), 5000);
  };

  const fetchTodos = async () => {
    try {
      const { data, error } = await supabase
        .from('todos')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      saveTodos(data || []);
    } catch (err) {
      handleAlert('error', 'Failed to fetch tasks: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateTodo = async (e) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      handleAlert('error', 'Task title is required!');
      return;
    }

    const category = formData.category === 'Create Custom...' 
      ? (formData.customCategory.trim() || 'General') 
      : formData.category;

    try {
      const newTodo = {
        title: formData.title.trim(),
        description: formData.description.trim() || null,
        priority: formData.priority,
        category: category,
        due_date: formData.due_date ? new Date(formData.due_date).toISOString() : null,
        color: formData.color,
        subtasks: formData.subtasks,
        completed: false,
        user_id: user.id
      };

      const { data, error } = await supabase
        .from('todos')
        .insert([newTodo])
        .select();

      if (error) throw error;

      saveTodos([data[0], ...todos]);
      setIsAddModalOpen(false);
      setFormData(defaultFormData);
      handleAlert('success', 'Task added to notebook!');
    } catch (err) {
      handleAlert('error', 'Failed to create task: ' + err.message);
    }
  };

  const handleUpdateTodo = async (e) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      handleAlert('error', 'Task title is required!');
      return;
    }

    const category = formData.category === 'Create Custom...' 
      ? (formData.customCategory.trim() || 'General') 
      : formData.category;

    try {
      const updatedFields = {
        title: formData.title.trim(),
        description: formData.description.trim() || null,
        priority: formData.priority,
        category: category,
        due_date: formData.due_date ? new Date(formData.due_date).toISOString() : null,
        color: formData.color,
        subtasks: formData.subtasks
      };

      const { data, error } = await supabase
        .from('todos')
        .update(updatedFields)
        .eq('id', editingTodo.id)
        .select();

      if (error) throw error;

      saveTodos(todos.map(t => t.id === editingTodo.id ? data[0] : t));
      setIsEditModalOpen(false);
      setEditingTodo(null);
      setFormData(defaultFormData);
      handleAlert('success', 'Task updated successfully!');
    } catch (err) {
      handleAlert('error', 'Failed to update task: ' + err.message);
    }
  };

  const toggleTodoCompletion = async (todo) => {
    const nextCompleted = !todo.completed;
    try {
      // Optimistic update
      saveTodos(todos.map(t => t.id === todo.id ? { ...t, completed: nextCompleted } : t));

      const { error } = await supabase
        .from('todos')
        .update({ completed: nextCompleted })
        .eq('id', todo.id);

      if (error) throw error;
      handleAlert('success', nextCompleted ? 'Task marked completed! Good job!' : 'Task reopened.');
    } catch (err) {
      // Revert on error
      saveTodos(todos.map(t => t.id === todo.id ? { ...t, completed: todo.completed } : t));
      handleAlert('error', 'Failed to update task status: ' + err.message);
    }
  };

  const toggleSubtask = async (todo, subtaskId) => {
    const updatedSubtasks = todo.subtasks.map(sub => 
      sub.id === subtaskId ? { ...sub, completed: !sub.completed } : sub
    );

    try {
      // Optimistic update
      saveTodos(todos.map(t => t.id === todo.id ? { ...t, subtasks: updatedSubtasks } : t));

      const { error } = await supabase
        .from('todos')
        .update({ subtasks: updatedSubtasks })
        .eq('id', todo.id);

      if (error) throw error;
    } catch (err) {
      // Revert on error
      saveTodos(todos.map(t => t.id === todo.id ? { ...t, subtasks: todo.subtasks } : t));
      handleAlert('error', 'Failed to update subtask: ' + err.message);
    }
  };

  const executeDeleteTodo = async (todoId) => {
    try {
      const { error } = await supabase
        .from('todos')
        .delete()
        .eq('id', todoId);

      if (error) throw error;

      saveTodos(todos.filter(t => t.id !== todoId));
      handleAlert('success', 'Task removed from your notebook.');
    } catch (err) {
      handleAlert('error', 'Failed to delete task: ' + err.message);
    }
  };

  const handleDeleteTodo = (todoId) => {
    setConfirmModal({
      isOpen: true,
      title: '🗑️ Erase Task?',
      message: 'Are you sure you want to scrub this task from your notebook?',
      onConfirm: () => executeDeleteTodo(todoId)
    });
  };

  const executeClearCompleted = async (completedIds) => {
    try {
      const { error } = await supabase
        .from('todos')
        .delete()
        .in('id', completedIds);

      if (error) throw error;

      saveTodos(todos.filter(t => !t.completed));
      handleAlert('success', 'Cleared completed tasks!');
    } catch (err) {
      handleAlert('error', 'Failed to clear tasks: ' + err.message);
    }
  };

  const handleClearCompleted = () => {
    const completedIds = todos.filter(t => t.completed).map(t => t.id);
    if (completedIds.length === 0) return;

    setConfirmModal({
      isOpen: true,
      title: '🧹 Sweep Completed?',
      message: `Are you sure you want to erase all ${completedIds.length} completed tasks?`,
      onConfirm: () => executeClearCompleted(completedIds)
    });
  };

  const handleLogout = () => {
    setConfirmModal({
      isOpen: true,
      title: '🚪 Exit Notebook?',
      message: 'Are you sure you want to close this page and log out?',
      onConfirm: async () => {
        localStorage.removeItem('sketchtodo-cache');
        await supabase.auth.signOut();
      }
    });
  };

  // Subtask form additions
  const addSubtaskToForm = () => {
    if (!subtaskInput.trim()) return;
    const newSub = {
      id: crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2, 9),
      title: subtaskInput.trim(),
      completed: false
    };
    setFormData({
      ...formData,
      subtasks: [...formData.subtasks, newSub]
    });
    setSubtaskInput('');
  };

  const removeSubtaskFromForm = (id) => {
    setFormData({
      ...formData,
      subtasks: formData.subtasks.filter(sub => sub.id !== id)
    });
  };

  const openAddModal = () => {
    setFormData(defaultFormData);
    setIsAddModalOpen(true);
  };

  const openEditModal = (todo) => {
    setEditingTodo(todo);
    setFormData({
      title: todo.title,
      description: todo.description || '',
      priority: todo.priority,
      category: categories.includes(todo.category) ? todo.category : 'Create Custom...',
      customCategory: categories.includes(todo.category) ? '' : todo.category,
      due_date: todo.due_date ? todo.due_date.substring(0, 16) : '',
      color: todo.color || 'note-yellow',
      subtasks: todo.subtasks || []
    });
    setIsEditModalOpen(true);
  };

  // Filter & Sort Logic
  const filteredTodos = todos
    .filter(todo => {
      // 1. Search Query
      const matchesSearch = 
        todo.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (todo.description && todo.description.toLowerCase().includes(searchQuery.toLowerCase()));
      
      // 2. Status Filter
      const matchesStatus = 
        statusFilter === 'all' ? true :
        statusFilter === 'active' ? !todo.completed :
        todo.completed;

      // 3. Priority Filter
      const matchesPriority = 
        priorityFilter === 'all' ? true :
        todo.priority === priorityFilter;

      // 4. Category Filter
      const matchesCategory = 
        categoryFilter === 'all' ? true :
        todo.category === categoryFilter;

      return matchesSearch && matchesStatus && matchesPriority && matchesCategory;
    })
    .sort((a, b) => {
      if (sortBy === 'created_desc') {
        return new Date(b.created_at) - new Date(a.created_at);
      }
      if (sortBy === 'due_asc') {
        if (!a.due_date) return 1;
        if (!b.due_date) return -1;
        return new Date(a.due_date) - new Date(b.due_date);
      }
      if (sortBy === 'priority_desc') {
        const priorityWeights = { high: 3, medium: 2, low: 1 };
        return priorityWeights[b.priority] - priorityWeights[a.priority];
      }
      return 0;
    });

  // Calculate Statistics
  const totalTasks = todos.length;
  const completedTasks = todos.filter(t => t.completed).length;
  const activeTasks = totalTasks - completedTasks;
  const completionPercentage = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  // Render Theme Widget
  const themes = ['yellow', 'pink', 'green', 'blue', 'orange'];

  // Color options for sticky notes
  const noteColors = [
    { class: 'note-yellow', label: 'Canary Yellow', hex: '#FEFDCC' },
    { class: 'note-pink', label: 'Bubblegum Pink', hex: '#FFD4EC' },
    { class: 'note-blue', label: 'Sky Blue', hex: '#D0EEFF' },
    { class: 'note-green', label: 'Mint Green', hex: '#D2FFD6' }
  ];

  return (
    <div style={{ maxWidth: '1100px', margin: '0 auto', width: '100%' }}>
      {/* HEADER SECTION */}
      <header className="sketch-card flex-between mb-4 scribble-animation" style={{ padding: '1rem 1.5rem', transform: 'rotate(-0.5deg)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span style={{ fontSize: '2rem' }}>✏️</span>
          <h1 style={{ fontSize: '2.2rem', margin: 0 }}>SketchTodo</h1>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
          {/* Theme Dot widget */}
          <div className="theme-selector-widget">
            {themes.map((t) => (
              <div
                key={t}
                className={`theme-dot ${theme === t ? 'active' : ''}`}
                style={{
                  backgroundColor: 
                    t === 'yellow' ? '#FFD23F' :
                    t === 'pink' ? '#FF9EC7' :
                    t === 'green' ? '#76E2B1' :
                    t === 'blue' ? '#6BA4FF' : '#FFAE73'
                }}
                onClick={() => setTheme(t)}
                title={`Switch to ${t} theme`}
              />
            ))}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ fontFamily: 'var(--font-hand)', fontSize: '1rem', fontWeight: 'bold' }} title={user.email}>
              {user.email.split('@')[0]}
            </span>
            <button onClick={handleLogout} className="btn-sketch sm accent" title="Log Out">
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </header>

      {/* ALERT BOX */}
      {alert && (
        <div className={`sketch-alert ${alert.type === 'success' ? 'success' : 'error'}`}>
          <AlertTriangle size={18} />
          <span>{alert.message}</span>
        </div>
      )}

      {/* STATS SECTION */}
      <section className="sketch-card mb-4" style={{ transform: 'rotate(0.5deg)' }}>
        <h2 style={{ fontSize: '1.6rem', marginBottom: '0.75rem', textAlign: 'left' }}>📈 Quick Stats</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '1rem', marginBottom: '1.25rem' }}>
          <div style={{ borderRight: '2px dashed var(--dark)', padding: '0.5rem' }}>
            <span style={{ fontFamily: 'var(--font-hand)', fontSize: '2.5rem', fontWeight: 'bold', display: 'block' }}>{totalTasks}</span>
            <span style={{ fontSize: '0.9rem', color: '#666', fontWeight: 'bold' }}>Total Tasks</span>
          </div>
          <div style={{ borderRight: '2px dashed var(--dark)', padding: '0.5rem' }}>
            <span style={{ fontFamily: 'var(--font-hand)', fontSize: '2.5rem', fontWeight: 'bold', display: 'block', color: 'green' }}>{completedTasks}</span>
            <span style={{ fontSize: '0.9rem', color: '#666', fontWeight: 'bold' }}>Completed</span>
          </div>
          <div style={{ borderRight: '2px dashed var(--dark)', padding: '0.5rem' }}>
            <span style={{ fontFamily: 'var(--font-hand)', fontSize: '2.5rem', fontWeight: 'bold', display: 'block', color: 'var(--accent)' }}>{activeTasks}</span>
            <span style={{ fontSize: '0.9rem', color: '#666', fontWeight: 'bold' }}>Outstanding</span>
          </div>
          <div style={{ padding: '0.5rem' }}>
            <span style={{ fontFamily: 'var(--font-hand)', fontSize: '2.5rem', fontWeight: 'bold', display: 'block' }}>{completionPercentage}%</span>
            <span style={{ fontSize: '0.9rem', color: '#666', fontWeight: 'bold' }}>Progress</span>
          </div>
        </div>

        <div>
          <div className="progress-bar-sketch">
            <div className="progress-fill-sketch" style={{ width: `${completionPercentage}%` }}></div>
          </div>
          <p style={{ fontFamily: 'var(--font-hand)', textAlign: 'right', marginTop: '0.35rem', fontSize: '0.95rem', fontWeight: 'bold' }}>
            {completionPercentage === 100 
              ? '🎉 Notebook clean! Time for a coffee!' 
              : completionPercentage > 50 
              ? '✏️ More than halfway done! Keep scribbling!' 
              : totalTasks > 0 
              ? '✍️ Every single sketch brings you closer!' 
              : '📓 No tasks sketched. Plan something fun!'}
          </p>
        </div>
      </section>

      {/* FILTER & CONTROL PANEL */}
      <section className="sketch-card mb-4" style={{ transform: 'rotate(-0.3deg)', padding: '1.25rem' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'center', justifyContent: 'space-between' }}>
          
          {/* Left search */}
          <div style={{ flex: '1 1 240px', minWidth: '200px' }}>
            <input
              type="text"
              placeholder="🔍 Search sketches..."
              className="input-sketch"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          {/* Right layout and add button */}
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            {/* View Mode Toggle */}
            <div style={{ display: 'flex', border: '3px solid var(--dark)', borderRadius: '8px', overflow: 'hidden' }}>
              <button
                onClick={() => setViewMode('grid')}
                style={{
                  background: viewMode === 'grid' ? 'var(--primary)' : 'var(--white)',
                  border: 'none',
                  padding: '0.5rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center'
                }}
                title="Sticky Note Grid View"
              >
                <LayoutGrid size={18} />
              </button>
              <button
                onClick={() => setViewMode('list')}
                style={{
                  background: viewMode === 'list' ? 'var(--primary)' : 'var(--white)',
                  border: 'none',
                  borderLeft: '3px solid var(--dark)',
                  padding: '0.5rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center'
                }}
                title="Notebook Planner List View"
              >
                <List size={18} />
              </button>
            </div>

            {/* Clear completed */}
            {completedTasks > 0 && (
              <button onClick={handleClearCompleted} className="btn-sketch secondary sm">
                <Trash2 size={16} /> Clear Completed
              </button>
            )}

            {/* Add Task Button */}
            <button onClick={openAddModal} className="btn-sketch">
              <Plus size={20} /> Sketch Task
            </button>
          </div>
        </div>

        {/* Filter controls */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', marginTop: '1rem', borderTop: '2px dashed var(--dark)', paddingTop: '0.75rem' }}>
          
          {/* Status Filter */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
            <span style={{ fontFamily: 'var(--font-hand)', fontSize: '0.95rem', fontWeight: 'bold' }}>Status:</span>
            <select 
              className="select-sketch" 
              style={{ padding: '0.25rem 2rem 0.25rem 0.5rem', fontSize: '0.9rem', width: 'auto' }}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All</option>
              <option value="active">Active</option>
              <option value="completed">Completed</option>
            </select>
          </div>

          {/* Priority Filter */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
            <span style={{ fontFamily: 'var(--font-hand)', fontSize: '0.95rem', fontWeight: 'bold' }}>Priority:</span>
            <select 
              className="select-sketch" 
              style={{ padding: '0.25rem 2rem 0.25rem 0.5rem', fontSize: '0.9rem', width: 'auto' }}
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
            >
              <option value="all">All</option>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </div>

          {/* Category Filter */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
            <span style={{ fontFamily: 'var(--font-hand)', fontSize: '0.95rem', fontWeight: 'bold' }}>Category:</span>
            <select 
              className="select-sketch" 
              style={{ padding: '0.25rem 2rem 0.25rem 0.5rem', fontSize: '0.9rem', width: 'auto' }}
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="all">All</option>
              {categories.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          {/* Sorting */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', marginLeft: 'auto' }}>
            <span style={{ fontFamily: 'var(--font-hand)', fontSize: '0.95rem', fontWeight: 'bold' }}>Sort:</span>
            <select 
              className="select-sketch" 
              style={{ padding: '0.25rem 2rem 0.25rem 0.5rem', fontSize: '0.9rem', width: 'auto' }}
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              <option value="created_desc">Created (Newest)</option>
              <option value="due_asc">Due Date (Soonest)</option>
              <option value="priority_desc">Priority (High-Low)</option>
            </select>
          </div>

        </div>
      </section>

      {/* TODO LIST CONTENT */}
      {loading ? (
        <div className="sketch-card text-center" style={{ padding: '4rem' }}>
          <h2 className="scribble-animation">🖋️ Sharpening pencils...</h2>
          <p style={{ fontFamily: 'var(--font-hand)', marginTop: '0.5rem' }}>Fetching your sketches from database.</p>
        </div>
      ) : filteredTodos.length === 0 ? (
        <div className="sketch-card text-center" style={{ padding: '4rem', transform: 'rotate(0.5deg)' }}>
          <span style={{ fontSize: '3rem' }}>📓</span>
          <h2 style={{ fontSize: '1.8rem', marginTop: '1rem' }}>No task sketches found!</h2>
          <p style={{ fontFamily: 'var(--font-hand)', marginTop: '0.5rem', color: '#666' }}>
            {todos.length === 0 
              ? "Your planner is empty. Click 'Sketch Task' to write down your first task!" 
              : "No tasks match your filter setup. Adjust search or dropdown selections!"}
          </p>
          {todos.length === 0 && (
            <button onClick={openAddModal} className="btn-sketch mt-4">
              <Plus size={18} /> Make First Entry
            </button>
          )}
        </div>
      ) : viewMode === 'grid' ? (
        /* STICKY NOTES GRID VIEW */
        <div className="sticky-note-grid">
          {filteredTodos.map((todo, idx) => {
            // Apply slight random rotation for wobbly sketch feeling
            const rotations = ['-1.5deg', '1deg', '-1deg', '1.5deg', '-0.8deg', '0.8deg'];
            const rot = rotations[idx % rotations.length];
            const colorClass = todo.color || 'note-yellow';
            
            // Calculate subtask status
            const subs = todo.subtasks || [];
            const completedSubs = subs.filter(s => s.completed).length;
            const totalSubs = subs.length;

            return (
              <div 
                key={todo.id} 
                className={`sticky-note ${colorClass} ${todo.completed ? 'completed' : ''}`}
                style={{ 
                  '--rotation': rot,
                  backgroundColor: todo.completed ? '#EAE5DD' : 
                    colorClass === 'note-pink' ? '#FFD4EC' :
                    colorClass === 'note-blue' ? '#D0EEFF' :
                    colorClass === 'note-green' ? '#D2FFD6' : '#FEFDCC'
                }}
              >
                {/* Paper Tape */}
                {!todo.completed && <div className="sticky-note-tape"></div>}

                {/* Header */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', width: '100%' }}>
                  <div className="flex-between">
                    <span className={`todo-badge badge-${todo.priority}`}>
                      {todo.priority.toUpperCase()}
                    </span>
                    <span className="todo-badge badge-category">
                      {todo.category}
                    </span>
                  </div>

                  <div className="todo-header mt-4">
                    <label className="checkbox-container" style={{ alignItems: 'flex-start', flex: 1 }}>
                      <input 
                        type="checkbox" 
                        checked={todo.completed} 
                        onChange={() => toggleTodoCompletion(todo)} 
                      />
                      <span className="checkmark" style={{ marginTop: '2px' }}></span>
                      <span className="todo-title">{todo.title}</span>
                    </label>
                  </div>

                  {todo.description && (
                    <p style={{ 
                      fontSize: '0.9rem', 
                      color: '#444', 
                      marginTop: '0.5rem', 
                      lineHeight: '1.3', 
                      fontFamily: 'var(--font-sans)',
                      wordBreak: 'break-word',
                      maxHeight: '80px',
                      overflow: 'auto'
                    }}>
                      {todo.description}
                    </p>
                  )}
                </div>

                {/* Subtask list */}
                {totalSubs > 0 && (
                  <div className="subtasks-wrapper">
                    <p style={{ fontFamily: 'var(--font-hand)', fontSize: '0.85rem', fontWeight: 'bold', marginBottom: '0.25rem' }}>
                      Checklist ({completedSubs}/{totalSubs}):
                    </p>
                    <div style={{ maxHeight: '90px', overflowY: 'auto', paddingRight: '4px' }}>
                      {subs.map(sub => (
                        <div 
                          key={sub.id} 
                          className={`subtask-item ${sub.completed ? 'completed' : ''}`}
                          onClick={() => toggleSubtask(todo, sub.id)}
                        >
                          <span className={`subtask-checkbox ${sub.completed ? 'checked' : ''}`}>
                            {sub.completed && '✓'}
                          </span>
                          <span style={{ fontSize: '0.85rem' }}>{sub.title}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Footer Controls */}
                <div className="flex-between mt-4" style={{ borderTop: '1px dashed rgba(18,18,18,0.2)', paddingTop: '0.5rem', width: '100%' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.8rem', color: '#555' }}>
                    {todo.due_date && (
                      <>
                        <Calendar size={12} />
                        <span>{new Date(todo.due_date).toLocaleDateString(undefined, {month: 'short', day: 'numeric'})}</span>
                      </>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: '0.35rem' }}>
                    <button 
                      onClick={() => openEditModal(todo)} 
                      className="btn-sketch sm secondary"
                      style={{ padding: '0.25rem 0.4rem' }}
                      title="Edit task sketch"
                    >
                      <Edit3 size={12} />
                    </button>
                    <button 
                      onClick={() => handleDeleteTodo(todo.id)} 
                      className="btn-sketch sm accent"
                      style={{ padding: '0.25rem 0.4rem' }}
                      title="Delete task sketch"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* NOTEBOOK PLANNER LIST VIEW */
        <ul className="todo-list">
          {filteredTodos.map((todo, idx) => {
            const rotations = ['-0.5deg', '0.3deg', '-0.3deg', '0.5deg'];
            const rot = rotations[idx % rotations.length];
            const colorClass = todo.color || 'note-yellow';
            
            const subs = todo.subtasks || [];
            const completedSubs = subs.filter(s => s.completed).length;
            const totalSubs = subs.length;

            return (
              <li 
                key={todo.id} 
                className={`todo-item ${todo.completed ? 'completed' : ''}`}
                style={{ 
                  transform: `rotate(${rot})`,
                  borderLeftWidth: '10px',
                  borderLeftColor: 
                    todo.completed ? '#777' :
                    colorClass === 'note-pink' ? '#FF9EC7' :
                    colorClass === 'note-blue' ? '#6BA4FF' :
                    colorClass === 'note-green' ? '#76E2B1' : '#FFD23F'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
                  
                  <div style={{ flex: '1 1 300px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.5rem' }}>
                      <span className={`todo-badge badge-${todo.priority}`}>
                        {todo.priority.toUpperCase()}
                      </span>
                      <span className="todo-badge badge-category">
                        {todo.category}
                      </span>
                      {todo.due_date && (
                        <span style={{ fontSize: '0.8rem', color: '#555', display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
                          <Calendar size={12} />
                          {new Date(todo.due_date).toLocaleString(undefined, {month: 'short', day: 'numeric', hour: '2-digit', minute:'2-digit'})}
                        </span>
                      )}
                    </div>

                    <label className="checkbox-container" style={{ alignItems: 'flex-start' }}>
                      <input 
                        type="checkbox" 
                        checked={todo.completed} 
                        onChange={() => toggleTodoCompletion(todo)} 
                      />
                      <span className="checkmark" style={{ marginTop: '2px' }}></span>
                      <span className="todo-title">{todo.title}</span>
                    </label>

                    {todo.description && (
                      <p style={{ fontSize: '0.95rem', color: '#444', marginLeft: '2.5rem', marginTop: '0.25rem', fontFamily: 'var(--font-sans)' }}>
                        {todo.description}
                      </p>
                    )}

                    {/* Subtasks */}
                    {totalSubs > 0 && (
                      <div className="subtasks-wrapper" style={{ marginLeft: '2.5rem' }}>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.25rem' }}>
                          {subs.map(sub => (
                            <div 
                              key={sub.id} 
                              className={`subtask-item ${sub.completed ? 'completed' : ''}`}
                              onClick={() => toggleSubtask(todo, sub.id)}
                              style={{ marginRight: '1rem' }}
                            >
                              <span className={`subtask-checkbox ${sub.completed ? 'checked' : ''}`}>
                                {sub.completed && '✓'}
                              </span>
                              <span style={{ fontSize: '0.85rem' }}>{sub.title}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginLeft: 'auto' }}>
                    <button onClick={() => openEditModal(todo)} className="btn-sketch sm secondary">
                      <Edit3 size={14} /> Edit
                    </button>
                    <button onClick={() => handleDeleteTodo(todo.id)} className="btn-sketch sm accent">
                      <Trash2 size={14} /> Remove
                    </button>
                  </div>

                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* CREATE / EDIT TASK MODAL */}
      {(isAddModalOpen || isEditModalOpen) && (
        <div className="modal-overlay">
          <div className="modal-content">
            <h2 className="mb-4" style={{ fontSize: '1.8rem', borderBottom: '3px dashed var(--dark)', paddingBottom: '0.5rem' }}>
              {isAddModalOpen ? '🖋️ Sketch New Task' : '✏️ Edit Task Sketch'}
            </h2>

            <form onSubmit={isAddModalOpen ? handleCreateTodo : handleUpdateTodo}>
              {/* Title */}
              <div className="form-group">
                <label className="form-label" htmlFor="task-title">Task Title</label>
                <input
                  id="task-title"
                  type="text"
                  className="input-sketch"
                  placeholder="What needs doing?"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  required
                />
              </div>

              {/* Description */}
              <div className="form-group">
                <label className="form-label" htmlFor="task-desc">Description</label>
                <textarea
                  id="task-desc"
                  className="input-sketch"
                  placeholder="Extra details..."
                  rows={2}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  style={{ resize: 'vertical', fontFamily: 'var(--font-sans)' }}
                />
              </div>

              {/* Priority & Category & Color Row */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="task-priority">Priority</label>
                  <select
                    id="task-priority"
                    className="select-sketch"
                    value={formData.priority}
                    onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                  >
                    <option value="low">Green (Low)</option>
                    <option value="medium">Yellow (Medium)</option>
                    <option value="high">Red (High)</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="task-category">Category</label>
                  <select
                    id="task-category"
                    className="select-sketch"
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  >
                    {categories.map(c => <option key={c} value={c}>{c}</option>)}
                    <option value="Create Custom...">+ Create Custom...</option>
                  </select>
                </div>
              </div>

              {/* Custom Category Input if selected */}
              {formData.category === 'Create Custom...' && (
                <div className="form-group">
                  <label className="form-label" htmlFor="custom-category">Custom Category Name</label>
                  <input
                    id="custom-category"
                    type="text"
                    className="input-sketch"
                    placeholder="Enter custom category"
                    value={formData.customCategory}
                    onChange={(e) => setFormData({ ...formData, customCategory: e.target.value })}
                    required
                  />
                </div>
              )}

              {/* Due Date & Sticky Color Row */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="task-due">Due Date</label>
                  <input
                    id="task-due"
                    type="datetime-local"
                    className="input-sketch"
                    value={formData.due_date}
                    onChange={(e) => setFormData({ ...formData, due_date: e.target.value })}
                    style={{ fontFamily: 'var(--font-sans)' }}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Sticky Note Color</label>
                  <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.25rem' }}>
                    {noteColors.map((c) => (
                      <button
                        key={c.class}
                        type="button"
                        className={`theme-dot ${formData.color === c.class ? 'active' : ''}`}
                        style={{
                          backgroundColor: c.hex,
                          width: '24px',
                          height: '24px',
                          border: '2px solid var(--dark)',
                          cursor: 'pointer',
                          padding: 0
                        }}
                        onClick={() => setFormData({ ...formData, color: c.class })}
                        title={c.label}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Checklist builder */}
              <div className="form-group" style={{ borderTop: '2px dashed var(--dark)', paddingTop: '0.75rem', marginTop: '0.5rem' }}>
                <label className="form-label">Checklist (Subtasks)</label>
                
                {/* Input row */}
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <input
                    type="text"
                    className="input-sketch"
                    placeholder="Add checklist subtask..."
                    value={subtaskInput}
                    onChange={(e) => setSubtaskInput(e.target.value)}
                    onKeyDown={(e) => { if(e.key === 'Enter') { e.preventDefault(); addSubtaskToForm(); } }}
                  />
                  <button type="button" onClick={addSubtaskToForm} className="btn-sketch secondary sm">
                    Add
                  </button>
                </div>

                {/* Subtask list */}
                {formData.subtasks.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', marginTop: '0.5rem', maxHeight: '120px', overflowY: 'auto' }}>
                    {formData.subtasks.map((sub) => (
                      <div key={sub.id} className="flex-between" style={{ background: 'var(--bg-color)', padding: '0.25rem 0.5rem', border: '2px solid var(--dark)', borderRadius: '4px' }}>
                        <span style={{ fontSize: '0.9rem', fontFamily: 'var(--font-hand)' }}>{sub.title}</span>
                        <button type="button" onClick={() => removeSubtaskFromForm(sub.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center' }}>
                          <Trash2 size={14} color="var(--accent)" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Action buttons */}
              <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end', marginTop: '1.5rem', borderTop: '3px dashed var(--dark)', paddingTop: '1rem' }}>
                <button
                  type="button"
                  onClick={() => { setIsAddModalOpen(false); setIsEditModalOpen(false); setEditingTodo(null); }}
                  className="btn-sketch secondary"
                >
                  Cancel
                </button>
                <button type="submit" className="btn-sketch">
                  {isAddModalOpen ? 'Create Sketch' : 'Save Changes'}
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* CUSTOM CONFIRMATION MODAL */}
      {confirmModal.isOpen && (
        <div className="modal-overlay">
          <div className="modal-content text-center" style={{ maxWidth: '400px', transform: 'rotate(1deg)' }}>
            <div className="sticky-note-tape"></div>
            <h2 className="mb-4" style={{ fontSize: '1.8rem', borderBottom: '3px dashed var(--dark)', paddingBottom: '0.5rem' }}>
              {confirmModal.title}
            </h2>
            <p style={{ fontFamily: 'var(--font-hand)', fontSize: '1.25rem', marginBottom: '1.5rem', lineHeight: '1.4' }}>
              {confirmModal.message}
            </p>
            <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center' }}>
              <button 
                onClick={() => {
                  confirmModal.onConfirm();
                  setConfirmModal({ isOpen: false, title: '', message: '', onConfirm: null });
                }} 
                className="btn-sketch accent"
                style={{ flex: 1 }}
              >
                Confirm
              </button>
              <button 
                onClick={() => setConfirmModal({ isOpen: false, title: '', message: '', onConfirm: null })} 
                className="btn-sketch secondary"
                style={{ flex: 1 }}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
