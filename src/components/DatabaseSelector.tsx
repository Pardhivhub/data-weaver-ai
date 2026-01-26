import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Database } from 'lucide-react';
import { useState } from 'react';
import { useToast } from '@/hooks/use-toast';

const DATABASES = [
    { value: 'postgresql://postgres@localhost:5432/triniti_db', label: 'triniti_db (30 tables)' },
    { value: 'postgresql://pardhivkrishna@localhost:5432/iiot_feedback', label: 'iiot_feedback (14 tables)' },
    { value: 'postgresql://pardhivkrishna@localhost:5432/trinity_db', label: 'trinity_db' },
    { value: 'triniti_db.sqlite', label: 'SQLite (Demo)' },
];

export function DatabaseSelector() {
    const [selectedDb, setSelectedDb] = useState(DATABASES[0].value);
    const { toast } = useToast();

    const handleDatabaseChange = async (value: string) => {
        try {
            const response = await fetch('http://localhost:8000/api/switch-database', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ connection_string: value }),
            });

            const result = await response.json();

            if (result.status === 'success') {
                setSelectedDb(value);
                toast({
                    title: 'Database Switched',
                    description: result.message,
                });
                // Reload page to refresh schemas
                window.location.reload();
            } else {
                toast({
                    title: 'Error',
                    description: result.message,
                    variant: 'destructive',
                });
            }
        } catch (error) {
            toast({
                title: 'Connection Error',
                description: 'Failed to switch database',
                variant: 'destructive',
            });
        }
    };

    return (
        <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-muted-foreground" />
            <Select value={selectedDb} onValueChange={handleDatabaseChange}>
                <SelectTrigger className="w-[200px] h-8 text-xs">
                    <SelectValue />
                </SelectTrigger>
                <SelectContent>
                    {DATABASES.map((db) => (
                        <SelectItem key={db.value} value={db.value} className="text-xs">
                            {db.label}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
        </div>
    );
}
