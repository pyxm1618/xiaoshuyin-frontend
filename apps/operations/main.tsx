import { mountOperations } from './operations';
import { operationsStaffSessions } from './staff-session';

const container = document.getElementById('root');
if (!container) throw new Error('Missing operations root');

mountOperations(container, operationsStaffSessions);
