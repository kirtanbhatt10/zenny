import React from 'react';
import { Button } from '@/components/ui/button';
import { Plus, Settings, BarChart3, Heart, MessageCircle, Target } from 'lucide-react';
import { useApp } from '@/contexts/AppContext';

export const Sidebar: React.FC = () => {
  const { currentPage, setCurrentPage, clearMessages } = useApp();

  const handleNewChat = () => {
    clearMessages();
    setCurrentPage('chat');
  };

  const menuItems = [
    {
      id: 'new-chat',
      label: 'New Chat',
      icon: Plus,
      action: handleNewChat,
      variant: 'default' as const
    },
    {
      id: 'emotional-graph',
      label: 'Emotional Graph',
      icon: BarChart3,
      action: () => setCurrentPage('emotional-graph'),
      variant: 'ghost' as const,
      active: currentPage === 'emotional-graph'
    },
    {
      id: 'tasks',
      label: 'My Tasks',
      icon: Target,
      action: () => setCurrentPage('tasks'),
      variant: 'ghost' as const,
      active: currentPage === 'tasks'
    },
    {
      id: 'settings',
      label: 'Settings',
      icon: Settings,
      action: () => setCurrentPage('settings'),
      variant: 'ghost' as const,
      active: currentPage === 'settings'
    }
  ];

  return (
    <div className="w-80 bg-sidebar-bg border-r border-border flex flex-col shadow-soft">
      {/* Logo */}
      <div className="p-6 border-b border-border">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-primary to-wellness-accent flex items-center justify-center shadow-glow">
            <Heart className="w-5 h-5 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground">Zenny</h1>
            <p className="text-xs text-muted-foreground">AI Wellness Companion</p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <div className="flex-1 p-4 space-y-2">
        {menuItems.map((item) => (
          <Button
            key={item.id}
            variant={item.id === 'new-chat' ? 'default' : item.active ? 'secondary' : 'ghost'}
            className={`w-full justify-start gap-3 h-12 text-left transition-all duration-200 ${
              item.id === 'new-chat' 
                ? 'bg-primary hover:bg-primary/90 text-primary-foreground shadow-glow' 
                : item.active 
                  ? 'bg-secondary text-secondary-foreground shadow-card' 
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
            }`}
            onClick={item.action}
          >
            <item.icon className="w-5 h-5" />
            <span className="font-medium">{item.label}</span>
          </Button>
        ))}
      </div>

      {/* Footer */}
      <div className="p-4 border-t border-border">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <MessageCircle className="w-4 h-4" />
          <span>Your wellness journey starts here</span>
        </div>
      </div>
    </div>
  );
};