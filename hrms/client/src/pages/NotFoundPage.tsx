import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/common';
import { useAuth } from '@/context/AuthContext';
import { homePathFor } from '@/lib/navigation';

export default function NotFoundPage() {
  const { user } = useAuth();
  return (
    <div className="card-surface">
      <EmptyState
        icon={Compass}
        title="Page not found"
        description="The page you are looking for doesn't exist or has been moved."
        action={<Button asChild><Link to={homePathFor(user?.role)}>Back to home</Link></Button>}
        className="py-24"
      />
    </div>
  );
}
