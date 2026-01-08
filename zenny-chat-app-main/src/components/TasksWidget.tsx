import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  CheckCircle2, 
  Circle, 
  Clock, 
  PlayCircle, 
  XCircle, 
  ArrowLeft,
  Loader2,
  Target,
  TrendingUp
} from 'lucide-react';
import { 
  Task, 
  getUserTasks, 
  updateTaskStatus, 
  getTaskStats,
  getCategoryIcon,
  getCategoryColor 
} from '@/utils/taskAPI';
import { useApp } from '@/contexts/AppContext';

interface TasksWidgetProps {
  onBack: () => void;
  userId?: string;
}

export const TasksWidget: React.FC<TasksWidgetProps> = ({ onBack, userId: propUserId }) => {
  const { tasks: contextTasks, userId: contextUserId } = useApp();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'all' | 'pending' | 'in_progress' | 'completed'>('all');
  const [stats, setStats] = useState<any>(null);

  // Use prop userId or context userId
  const userId = propUserId || contextUserId || 'default_user';

  useEffect(() => {
    console.log('TasksWidget: Loading tasks for userId:', userId);
    console.log('TasksWidget: Context tasks:', contextTasks);
    loadTasks();
    loadStats();
  }, [userId, activeTab]);

  // Also update when context tasks change - reload from API to get latest
  useEffect(() => {
    if (contextTasks.length > 0) {
      console.log('TasksWidget: Context tasks updated, reloading from API:', contextTasks);
      // Reload from API to get the latest saved tasks
      loadTasks();
    }
  }, [contextTasks.length]); // Only trigger when count changes

  const loadTasks = async () => {
    setLoading(true);
    try {
      console.log('TasksWidget: Fetching tasks from API for userId:', userId);
      const status = activeTab === 'all' ? undefined : activeTab;
      const userTasks = await getUserTasks(userId, status);
      console.log('TasksWidget: Received tasks from API:', userTasks);
      
      // Merge with context tasks
      const allTasks = [...userTasks];
      if (contextTasks.length > 0) {
        const contextTaskIds = new Set(userTasks.map(t => t.id));
        const uniqueContextTasks = contextTasks.filter(t => !contextTaskIds.has(t.id));
        allTasks.push(...uniqueContextTasks);
      }
      
      setTasks(allTasks);
      console.log('TasksWidget: Final tasks list:', allTasks);
    } catch (error) {
      console.error('Error loading tasks:', error);
      // Fallback to context tasks if API fails
      if (contextTasks.length > 0) {
        console.log('TasksWidget: Using context tasks as fallback');
        setTasks(contextTasks);
      }
    } finally {
      setLoading(false);
    }
  };

  const loadStats = async () => {
    try {
      const taskStats = await getTaskStats(userId);
      setStats(taskStats);
    } catch (error) {
      console.error('Error loading stats:', error);
    }
  };

  const handleStatusChange = async (taskId: string, newStatus: Task['status']) => {
    const updated = await updateTaskStatus(taskId, newStatus);
    if (updated) {
      setTasks(prev => prev.map(t => t.id === taskId ? updated : t));
      loadStats(); // Refresh stats
    }
  };

  const getStatusIcon = (status: Task['status']) => {
    switch (status) {
      case 'completed':
        return <CheckCircle2 className="w-4 h-4 text-green-600" />;
      case 'in_progress':
        return <PlayCircle className="w-4 h-4 text-blue-600" />;
      case 'skipped':
        return <XCircle className="w-4 h-4 text-gray-400" />;
      default:
        return <Circle className="w-4 h-4 text-gray-400" />;
    }
  };

  const getStatusColor = (status: Task['status']) => {
    switch (status) {
      case 'completed':
        return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200';
      case 'in_progress':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200';
      case 'skipped':
        return 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400';
      default:
        return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200';
    }
  };

  const filteredTasks = activeTab === 'all' 
    ? tasks 
    : tasks.filter(t => t.status === activeTab);

  return (
    <div className="flex flex-col h-full bg-background">
      {/* Header */}
      <div className="p-6 border-b border-border">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={onBack}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div className="flex-1">
            <h2 className="text-2xl font-bold text-foreground">My Tasks</h2>
            <p className="text-sm text-muted-foreground">Track your wellness journey</p>
            <p className="text-xs text-muted-foreground mt-1">User ID: {userId}</p>
          </div>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => {
              console.log('TasksWidget: Manual refresh triggered');
              loadTasks();
              loadStats();
            }}
            disabled={loading}
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
            Refresh
          </Button>
        </div>
      </div>

      {/* Stats */}
      {stats && (
        <div className="p-6 border-b border-border">
          <div className="grid grid-cols-4 gap-4">
            <Card className="p-4">
              <div className="flex items-center gap-2">
                <Target className="w-5 h-5 text-primary" />
                <div>
                  <p className="text-xs text-muted-foreground">Total</p>
                  <p className="text-2xl font-bold">{stats.total}</p>
                </div>
              </div>
            </Card>
            <Card className="p-4">
              <div className="flex items-center gap-2">
                <Circle className="w-5 h-5 text-yellow-600" />
                <div>
                  <p className="text-xs text-muted-foreground">Pending</p>
                  <p className="text-2xl font-bold">{stats.pending}</p>
                </div>
              </div>
            </Card>
            <Card className="p-4">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-green-600" />
                <div>
                  <p className="text-xs text-muted-foreground">Completed</p>
                  <p className="text-2xl font-bold">{stats.completed}</p>
                </div>
              </div>
            </Card>
            <Card className="p-4">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-blue-600" />
                <div>
                  <p className="text-xs text-muted-foreground">Rate</p>
                  <p className="text-2xl font-bold">{stats.completionRate.toFixed(0)}%</p>
                </div>
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)} className="flex-1 flex flex-col">
        <div className="px-6 pt-4">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="pending">Pending</TabsTrigger>
            <TabsTrigger value="in_progress">In Progress</TabsTrigger>
            <TabsTrigger value="completed">Completed</TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value={activeTab} className="flex-1 m-0 p-6">
          <ScrollArea className="h-full">
            {loading ? (
              <div className="flex items-center justify-center h-64">
                <Loader2 className="w-8 h-8 animate-spin text-primary" />
              </div>
            ) : filteredTasks.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-64 text-center">
                <Target className="w-16 h-16 text-muted-foreground mb-4" />
                <h3 className="text-lg font-semibold mb-2">No tasks found</h3>
                <p className="text-sm text-muted-foreground">
                  {activeTab === 'all' 
                    ? "You don't have any tasks yet. Tasks will be suggested based on your conversations."
                    : `You don't have any ${activeTab} tasks.`}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredTasks.map((task) => (
                  <Card key={task.id} className="p-5 hover:shadow-lg transition-shadow">
                    <div className="flex items-start gap-4">
                      <div className="flex-shrink-0 mt-1">
                        {getStatusIcon(task.status)}
                      </div>
                      
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-4 mb-2">
                          <div className="flex-1">
                            <h3 className="font-semibold text-foreground mb-1">{task.title}</h3>
                            <p className="text-sm text-muted-foreground mb-3">{task.description}</p>
                          </div>
                          <Badge className={getStatusColor(task.status)}>
                            {task.status.replace('_', ' ')}
                          </Badge>
                        </div>

                        <div className="flex items-center gap-4 flex-wrap">
                          <Badge variant="outline" className={getCategoryColor(task.category)}>
                            <span className="mr-1">{getCategoryIcon(task.category)}</span>
                            {task.category.replace('_', ' ')}
                          </Badge>
                          
                          <div className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Clock className="w-3 h-3" />
                            <span>{task.estimatedTime} min</span>
                          </div>

                          <Badge variant="outline" className="text-xs">
                            {task.difficulty}
                          </Badge>
                        </div>

                        <div className="flex items-center gap-2 mt-4">
                          {task.status === 'pending' && (
                            <>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleStatusChange(task.id, 'in_progress')}
                              >
                                <PlayCircle className="w-4 h-4 mr-1" />
                                Start
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleStatusChange(task.id, 'completed')}
                              >
                                <CheckCircle2 className="w-4 h-4 mr-1" />
                                Complete
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => handleStatusChange(task.id, 'skipped')}
                              >
                                Skip
                              </Button>
                            </>
                          )}
                          
                          {task.status === 'in_progress' && (
                            <>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleStatusChange(task.id, 'completed')}
                              >
                                <CheckCircle2 className="w-4 h-4 mr-1" />
                                Mark Complete
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => handleStatusChange(task.id, 'pending')}
                              >
                                Back to Pending
                              </Button>
                            </>
                          )}

                          {task.status === 'completed' && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleStatusChange(task.id, 'in_progress')}
                            >
                              Reopen
                            </Button>
                          )}

                          {task.status === 'skipped' && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleStatusChange(task.id, 'pending')}
                            >
                              Restore
                            </Button>
                          )}
                        </div>

                        {task.completedAt && (
                          <p className="text-xs text-muted-foreground mt-2">
                            Completed: {new Date(task.completedAt).toLocaleDateString()}
                          </p>
                        )}
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </ScrollArea>
        </TabsContent>
      </Tabs>
    </div>
  );
};

