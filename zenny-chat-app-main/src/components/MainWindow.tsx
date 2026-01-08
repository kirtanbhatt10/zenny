import React from 'react';
import { ChatWidget } from './ChatWidget';
import { SettingsWidget } from './SettingsWidget';
import { EmotionalGraphWidget } from './EmotionalGraphWidget';
import { TasksWidget } from './TasksWidget';
import { Sidebar } from './Sidebar';
import { useApp } from '@/contexts/AppContext';

export const MainWindow: React.FC = () => {
  const { currentPage, setCurrentPage, userId } = useApp();

  const renderCurrentPage = () => {
    switch (currentPage) {
      case 'settings':
        return <SettingsWidget onBack={() => setCurrentPage('chat')} />;
      case 'emotional-graph':
        return <EmotionalGraphWidget onBack={() => setCurrentPage('chat')} />;
      case 'tasks':
        return <TasksWidget onBack={() => setCurrentPage('chat')} userId={userId} />;
      default:
        return <ChatWidget />;
    }
  };

  return (
    <div className="flex h-screen max-w-[1000px] mx-auto bg-background border border-border rounded-lg overflow-hidden shadow-soft">
      <Sidebar />
      <div className="flex-1">
        {renderCurrentPage()}
      </div>
    </div>
  );
};