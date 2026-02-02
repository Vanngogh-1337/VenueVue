import { Switch, Route } from "wouter";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./lib/queryClient";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/theme-provider";
import NotFound from "@/pages/not-found";
import MainLayout from "@/components/layouts/main-layout";
import Home from "@/pages/home";
import Venues from "@/pages/venues";
import MapPage from "@/pages/map";
import Stories from "@/pages/stories";
import CheckIn from "@/pages/check-in";
import Profile from "@/pages/profile";
import Admin from "@/pages/admin";
import Matches from "@/pages/matches";
import Chat from "@/pages/chat";
import Inbox from "@/pages/inbox";
import RecentlyMet from "@/pages/recently-met";
import UserProfile from "@/pages/user-profile";
import VenueDashboard from "@/pages/venue-dashboard";
import Settings from "@/pages/settings";
import Following from "@/pages/following";
import ProtectedRoute from "@/components/protected-route";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      
      {/* Protected Routes */}
      <Route path="/venues">
        <ProtectedRoute>
          <Venues />
        </ProtectedRoute>
      </Route>

      <Route path="/map">
        <ProtectedRoute>
          <MapPage />
        </ProtectedRoute>
      </Route>

      <Route path="/stories">
        <ProtectedRoute>
          <Stories />
        </ProtectedRoute>
      </Route>
      
      <Route path="/venue/:id">
        {(params) => (
          <ProtectedRoute>
            <CheckIn />
          </ProtectedRoute>
        )}
      </Route>
      
      <Route path="/profile">
        <ProtectedRoute>
          <Profile />
        </ProtectedRoute>
      </Route>

      <Route path="/settings">
        <ProtectedRoute>
          <Settings />
        </ProtectedRoute>
      </Route>

      <Route path="/following">
        <ProtectedRoute>
          <Following />
        </ProtectedRoute>
      </Route>

      <Route path="/recently-met">
        <ProtectedRoute>
          <RecentlyMet />
        </ProtectedRoute>
      </Route>

      <Route path="/user/:id">
        {(params) => (
          <ProtectedRoute>
            <UserProfile />
          </ProtectedRoute>
        )}
      </Route>
      
      <Route path="/admin">
        <ProtectedRoute>
          <Admin />
        </ProtectedRoute>
      </Route>

      <Route path="/venue/dashboard">
        <ProtectedRoute>
          <VenueDashboard />
        </ProtectedRoute>
      </Route>
      
      <Route path="/matches">
        <ProtectedRoute>
          <Matches />
        </ProtectedRoute>
      </Route>
      
      <Route path="/chat/:userId">
        {(params) => (
          <ProtectedRoute>
            <Chat />
          </ProtectedRoute>
        )}
      </Route>
      
      <Route path="/inbox">
        <ProtectedRoute>
          <Inbox />
        </ProtectedRoute>
      </Route>
      
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <TooltipProvider>
          <MainLayout>
            <Router />
          </MainLayout>
          <Toaster />
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
