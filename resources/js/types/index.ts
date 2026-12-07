export interface User {
    id: number;
    name: string;
    email: string;
    email_verified_at: string | null;
}

export interface OrganizationRole {
    id: number;
    organization_id: string;
    name: string;
    can_invite: boolean;
    can_assign: boolean;
    can_manage_tasks: boolean;
}

export interface OrganizationPermissions {
    owner: boolean;
    can_invite: boolean;
    can_assign: boolean;
    can_manage_tasks: boolean;
}

export interface Organization {
    id: string;
    user_id: number;
    name: string;
    created_at: string;
    owner?: User;
    members?: User[];
    roles?: OrganizationRole[];
    members_count?: number;
    boards_count?: number;
}

export interface OrganizationInvitation {
    id: number;
    organization_id: string;
    user_id: number;
    invited_by_id: number;
    status: 'pending' | 'accepted' | 'declined';
    created_at: string;
    organization?: Organization;
    user?: User;
    invited_by?: User;
}

export type NotificationType =
    | 'card_assigned'
    | 'card_status_changed'
    | 'card_comment'
    | 'organization_invited'
    | 'card_deadline';

export interface Notification {
    id: number;
    user_id: number;
    type: NotificationType;
    title: string;
    body: string;
    url: string;
    card_id: number | null;
    read_at: string | null;
    created_at: string;
}

export interface NotificationSummary {
    items: Notification[];
    unread: number;
}

export interface BoardSummary {
    id: string;
    user_id: number;
    organization_id: string | null;
    name: string;
    created_at: string;
    organization?: Organization;
    columns_count?: number;
}

export interface Comment {
    id: number;
    card_id: number;
    user_id: number;
    body: string;
    created_at: string;
    user?: User;
}

export interface Subtask {
    id: number;
    card_id: number;
    title: string;
    position: number;
    completed_at: string | null;
    created_at: string;
    updated_at: string;
}

export interface Card {
    id: number;
    board_column_id: number;
    title: string;
    description: string;
    position: number;
    start_date: string | null;
    due_date: string | null;
    completed_at: string | null;
    assignees?: User[];
    dependencies?: Card[];
    subtasks?: Subtask[];
    comments?: Comment[];
    comments_count?: number;
}

export interface BoardColumn {
    id: number;
    board_id: string;
    name: string;
    position: number;
    cards: Card[];
}

export interface Board extends BoardSummary {
    columns: BoardColumn[];
}

export interface SharedProps {
    name: string;
    status: string | null;
    auth: {
        user: User | null;
    };
    notifications?: NotificationSummary;
    organizations: Organization[];
    [key: string]: unknown;
}
