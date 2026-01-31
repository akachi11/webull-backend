// controllers/notificationController.ts
import { Response } from 'express';
import { AuthRequest } from '../middlewares/auth.js';
import Notification from '../models/Notifications.js';

/**
 * GET /api/notifications
 * Get user's notifications with pagination
 * Does NOT automatically mark as read - frontend must call markAsRead explicitly
 */
// In notificationController.ts - UPDATE getNotifications

export const getNotifications = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;
    const { page = 1, limit = 20, unreadOnly = false, actionRequired = false } = req.query;

    if (!userId) {
      res.status(401).json({ message: 'User not authenticated' });
      return;
    }

    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const skip = (pageNum - 1) * limitNum;

    // Build query
    const query: any = { userId };
    if (unreadOnly === 'true') {
      query.isRead = false;
    }
    if (actionRequired === 'true') {
      query.requiresAction = true;
    }

    const notifications = await Notification.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum);

    const totalCount = await Notification.countDocuments(query);
    const unreadCount = await Notification.countDocuments({ userId, isRead: false });
    const actionRequiredCount = await Notification.countDocuments({ userId, requiresAction: true });

    res.json({
      notifications,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total: totalCount,
        totalPages: Math.ceil(totalCount / limitNum)
      },
      unreadCount,
      actionRequiredCount  // ← NEW: frontend can show badge for actions needed
    });
  } catch (error) {
    console.error('Error fetching notifications:', error);
    res.status(500).json({ message: 'Failed to fetch notifications' });
  }
};

/**
 * GET /api/notifications/unread-count
 * Get count of unread notifications
 */
export const getUnreadCount = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;

    if (!userId) {
      res.status(401).json({ message: 'User not authenticated' });
      return;
    }

    const unreadCount = await Notification.countDocuments({ 
      userId, 
      isRead: false 
    });

    res.json({ unreadCount });
  } catch (error) {
    console.error('Error fetching unread count:', error);
    res.status(500).json({ message: 'Failed to fetch unread count' });
  }
};

/**
 * PUT /api/notifications/:notificationId/read
 * Mark a notification as read
 */
export const markAsRead = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;
    const rawNotificationId = req.params.notificationId;
    if (!rawNotificationId || Array.isArray(rawNotificationId)) {
      res.status(400).json({ message: 'Invalid notificationId' });
      return;
    }
    const notificationId = rawNotificationId;

    if (!userId) {
      res.status(401).json({ message: 'User not authenticated' });
      return;
    }

    const notification = await Notification.findOneAndUpdate(
      { _id: notificationId as any, userId }, // Verify ownership
      {
        isRead: true,
        readAt: new Date()
      },
      { new: true }
    );

    if (!notification) {
      res.status(404).json({ message: 'Notification not found' });
      return;
    }

    res.json({
      success: true,
      notification
    });
  } catch (error) {
    console.error('Error marking notification as read:', error);
    res.status(500).json({ message: 'Failed to mark notification as read' });
  }
};

/**
 * PUT /api/notifications/mark-all-read
 * Mark all notifications as read
 */
export const markAllAsRead = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;

    if (!userId) {
      res.status(401).json({ message: 'User not authenticated' });
      return;
    }

    const result = await Notification.updateMany(
      { userId, isRead: false },
      { 
        isRead: true,
        readAt: new Date()
      }
    );

    res.json({
      success: true,
      message: 'All notifications marked as read',
      modifiedCount: result.modifiedCount
    });
  } catch (error) {
    console.error('Error marking all notifications as read:', error);
    res.status(500).json({ message: 'Failed to mark all notifications as read' });
  }
};

/**
 * PUT /api/notifications/mark-multiple-read
 * Mark multiple notifications as read (useful for batch operations)
 */
export const markMultipleAsRead = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;
    const { notificationIds } = req.body;

    if (!userId) {
      res.status(401).json({ message: 'User not authenticated' });
      return;
    }

    if (!Array.isArray(notificationIds) || notificationIds.length === 0) {
      res.status(400).json({ message: 'Invalid notification IDs' });
      return;
    }

    const result = await Notification.updateMany(
      { 
        _id: { $in: notificationIds },
        userId, // Ensure user owns these notifications
        isRead: false 
      },
      { 
        isRead: true,
        readAt: new Date()
      }
    );

    res.json({
      success: true,
      message: `${result.modifiedCount} notifications marked as read`,
      modifiedCount: result.modifiedCount
    });
  } catch (error) {
    console.error('Error marking multiple notifications as read:', error);
    res.status(500).json({ message: 'Failed to mark notifications as read' });
  }
};

/**
 * DELETE /api/notifications/:notificationId
 * Delete a notification
 */
export const deleteNotification = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;
    const rawNotificationId = req.params.notificationId;
    if (!rawNotificationId || Array.isArray(rawNotificationId)) {
      res.status(400).json({ message: 'Invalid notificationId' });
      return;
    }
    const notificationId = rawNotificationId;

    if (!userId) {
      res.status(401).json({ message: 'User not authenticated' });
      return;
    }

    const notification = await Notification.findOneAndDelete({ 
      _id: notificationId as any,
      userId // Ensure ownership
    });

    if (!notification) {
      res.status(404).json({ message: 'Notification not found' });
      return;
    }

    res.json({
      success: true,
      message: 'Notification deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting notification:', error);
    res.status(500).json({ message: 'Failed to delete notification' });
  }
};

/**
 * DELETE /api/notifications/clear-all
 * Delete all notifications for user
 */
export const clearAllNotifications = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;

    if (!userId) {
      res.status(401).json({ message: 'User not authenticated' });
      return;
    }

    const result = await Notification.deleteMany({ userId });

    res.json({
      success: true,
      message: 'All notifications cleared',
      deletedCount: result.deletedCount
    });
  } catch (error) {
    console.error('Error clearing notifications:', error);
    res.status(500).json({ message: 'Failed to clear notifications' });
  }
};