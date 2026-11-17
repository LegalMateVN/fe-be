import { SetMetadata } from '@nestjs/common';
import { DataRole } from './assistant-data-token.service';

export const DATA_ROLE_KEY = 'assistantDataRole';

// The one role whose data token a controller accepts.
export const AssistantDataRole = (role: DataRole) =>
  SetMetadata(DATA_ROLE_KEY, role);
