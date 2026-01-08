const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export interface Task {
  id: string;
  userId?: string;
  sessionId?: string;
  title: string;
  description: string;
  category: 'mindfulness' | 'social' | 'physical' | 'creative' | 'self_care' | 'gratitude' | 'routine' | 'reflection';
  difficulty: 'easy' | 'medium' | 'hard';
  estimatedTime: number;
  status: 'pending' | 'in_progress' | 'completed' | 'skipped';
  assignedAt: string | Date;
  dueDate?: string | Date;
  completedAt?: string | Date;
  notes?: string;
}

export interface TaskStats {
  total: number;
  pending: number;
  in_progress: number;
  completed: number;
  skipped: number;
  completionRate: number;
}

/**
 * Suggest tasks based on emotion
 */
export const suggestTasks = async (
  emotionScore: number,
  primaryEmotion: 'positive' | 'negative' | 'neutral',
  intensity: number,
  keywords: string[] = [],
  userId?: string,
  sessionId?: string
): Promise<Task[]> => {
  try {
    const res = await fetch(`${API_URL}/api/tasks/suggest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        emotionScore,
        primaryEmotion,
        intensity,
        keywords,
        userId,
        sessionId,
      }),
    });

    if (!res.ok) {
      throw new Error('Failed to suggest tasks');
    }

    const data = await res.json();
    return data.tasks || [];
  } catch (error) {
    console.error('Error suggesting tasks:', error);
    return [];
  }
};

/**
 * Get user tasks
 */
export const getUserTasks = async (userId: string, status?: Task['status']): Promise<Task[]> => {
  try {
    const url = status 
      ? `${API_URL}/api/tasks/user/${userId}?status=${status}`
      : `${API_URL}/api/tasks/user/${userId}`;
    
    console.log('taskAPI: Fetching tasks from:', url);
    const res = await fetch(url);
    
    if (!res.ok) {
      const errorText = await res.text();
      console.error('taskAPI: Failed to get user tasks:', res.status, errorText);
      throw new Error(`Failed to get user tasks: ${res.status}`);
    }

    const data = await res.json();
    console.log('taskAPI: Received tasks:', data.tasks?.length || 0, 'tasks');
    return data.tasks || [];
  } catch (error) {
    console.error('Error getting user tasks:', error);
    return [];
  }
};

/**
 * Get session tasks
 */
export const getSessionTasks = async (sessionId: string): Promise<Task[]> => {
  try {
    const res = await fetch(`${API_URL}/api/tasks/session/${sessionId}`);
    
    if (!res.ok) {
      throw new Error('Failed to get session tasks');
    }

    const data = await res.json();
    return data.tasks || [];
  } catch (error) {
    console.error('Error getting session tasks:', error);
    return [];
  }
};

/**
 * Update task status
 */
export const updateTaskStatus = async (
  taskId: string,
  status: Task['status'],
  notes?: string
): Promise<Task | null> => {
  try {
    const res = await fetch(`${API_URL}/api/tasks/${taskId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, notes }),
    });

    if (!res.ok) {
      throw new Error('Failed to update task');
    }

    const data = await res.json();
    return data.task || null;
  } catch (error) {
    console.error('Error updating task:', error);
    return null;
  }
};

/**
 * Get task statistics
 */
export const getTaskStats = async (userId?: string): Promise<TaskStats | null> => {
  try {
    const url = userId 
      ? `${API_URL}/api/tasks/stats/${userId}`
      : `${API_URL}/api/tasks/stats`;
    
    const res = await fetch(url);
    
    if (!res.ok) {
      throw new Error('Failed to get task stats');
    }

    const data = await res.json();
    return data.stats || null;
  } catch (error) {
    console.error('Error getting task stats:', error);
    return null;
  }
};

/**
 * Delete task
 */
export const deleteTask = async (taskId: string): Promise<boolean> => {
  try {
    const res = await fetch(`${API_URL}/api/tasks/${taskId}`, {
      method: 'DELETE',
    });

    return res.ok;
  } catch (error) {
    console.error('Error deleting task:', error);
    return false;
  }
};

/**
 * Get category icon
 */
export const getCategoryIcon = (category: Task['category']): string => {
  const icons: Record<Task['category'], string> = {
    mindfulness: '🧘',
    social: '👥',
    physical: '🏃',
    creative: '🎨',
    self_care: '💆',
    gratitude: '🙏',
    routine: '📋',
    reflection: '💭',
  };
  return icons[category] || '📝';
};

/**
 * Get category color
 */
export const getCategoryColor = (category: Task['category']): string => {
  const colors: Record<Task['category'], string> = {
    mindfulness: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
    social: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
    physical: 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200',
    creative: 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200',
    self_care: 'bg-pink-100 text-pink-800 dark:bg-pink-900 dark:text-pink-200',
    gratitude: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200',
    routine: 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200',
    reflection: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-200',
  };
  return colors[category] || 'bg-gray-100 text-gray-800';
};

