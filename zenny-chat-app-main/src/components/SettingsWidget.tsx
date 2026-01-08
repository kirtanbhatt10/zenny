import React from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { ArrowLeft, Moon, Sun, Volume2, VolumeX, Trash2 } from 'lucide-react';
import { useTheme } from '@/contexts/ThemeContext';
import { useApp } from '@/contexts/AppContext';
import { useToast } from '@/hooks/use-toast';

interface SettingsWidgetProps {
  onBack: () => void;
}

export const SettingsWidget: React.FC<SettingsWidgetProps> = ({ onBack }) => {
  const { theme, toggleTheme } = useTheme();
  const { voiceEnabled, toggleVoice, clearMessages } = useApp();
  const { toast } = useToast();

  const handleClearData = () => {
    clearMessages();
    toast({
      title: "Session data cleared",
      description: "All chat messages and mood data have been removed.",
    });
  };

  return (
    <div className="h-full bg-chat-bg p-6">
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <Button
            variant="ghost"
            size="sm"
            onClick={onBack}
            className="p-2 h-auto rounded-full hover:bg-muted"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <h1 className="text-3xl font-bold text-foreground">Settings</h1>
            <p className="text-muted-foreground">Customize your Zenny experience</p>
          </div>
        </div>

        {/* Theme Settings */}
        <Card className="shadow-card border-border">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {theme === 'light' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
              Appearance
            </CardTitle>
            <CardDescription>
              Choose between light and dark theme
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <Label htmlFor="theme-toggle" className="text-base font-medium">
                  Dark mode
                </Label>
                <p className="text-sm text-muted-foreground">
                  Toggle between light and dark appearance
                </p>
              </div>
              <Switch
                id="theme-toggle"
                checked={theme === 'dark'}
                onCheckedChange={toggleTheme}
                className="data-[state=checked]:bg-primary"
              />
            </div>
          </CardContent>
        </Card>

        {/* Voice Settings */}
        <Card className="shadow-card border-border">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {voiceEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
              Voice Responses
            </CardTitle>
            <CardDescription>
              Enable text-to-speech for Zenny's responses
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <Label htmlFor="voice-toggle" className="text-base font-medium">
                  Voice responses
                </Label>
                <p className="text-sm text-muted-foreground">
                  Hear Zenny's responses spoken aloud
                </p>
              </div>
              <Switch
                id="voice-toggle"
                checked={voiceEnabled}
                onCheckedChange={toggleVoice}
                className="data-[state=checked]:bg-primary"
              />
            </div>
          </CardContent>
        </Card>

        {/* Data Management */}
        <Card className="shadow-card border-border">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Trash2 className="w-5 h-5" />
              Data Management
            </CardTitle>
            <CardDescription>
              Manage your session data and privacy
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="p-4 bg-muted/50 rounded-lg">
                <h4 className="font-medium text-foreground mb-2">Session Data</h4>
                <p className="text-sm text-muted-foreground mb-4">
                  Clear all chat messages and mood tracking data from this session. 
                  This action cannot be undone.
                </p>
                <Button 
                  variant="destructive" 
                  onClick={handleClearData}
                  className="w-full"
                >
                  <Trash2 className="w-4 h-4 mr-2" />
                  Clear Session Data
                </Button>
              </div>
              
              <div className="p-4 bg-wellness-accent/10 rounded-lg border border-wellness-accent/20">
                <h4 className="font-medium text-foreground mb-2">Privacy Note</h4>
                <p className="text-sm text-muted-foreground">
                  Zenny doesn't store your conversations permanently. All data is kept locally 
                  in your browser and is automatically cleared when you close the app.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Integration Notes */}
        <Card className="shadow-card border-border bg-primary/5">
          <CardHeader>
            <CardTitle className="text-primary">Coming Soon</CardTitle>
            <CardDescription>
              Features planned for future updates
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 text-sm text-muted-foreground">
              <p>• Advanced mood analysis with AI insights</p>
              <p>• Personalized wellness recommendations</p>
              <p>• Export mood tracking data</p>
              <p>• Integration with health apps</p>
              <p>• Custom notification reminders</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};