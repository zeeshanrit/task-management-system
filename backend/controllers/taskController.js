
const mongoose = require('mongoose');
const Task = require('../models/Task');

const TASK_STATUSES = Task.TASK_STATUSES;
const MAX_PAGE_LIMIT = 100;

function isValidTaskId(id) {
  return typeof id === 'string' && /^[a-f\d]{24}$/i.test(id);
}

function parsePositiveInteger(value, defaultValue, fieldName, max) {
  if (value === undefined) {
    return defaultValue;
  }

  if (!/^\d+$/.test(String(value))) {
    const error = new Error(`Invalid ${fieldName}`);
    error.statusCode = 400;
    throw error;
  }

  const parsedValue = Number(value);
  if (!Number.isSafeInteger(parsedValue) || parsedValue < 1 || (max && parsedValue > max)) {
    const error = new Error(
      max
        ? `Invalid ${fieldName}: expected a value from 1 to ${max}`
        : `Invalid ${fieldName}: expected a positive integer`
    );
    error.statusCode = 400;
    throw error;
  }

  return parsedValue;
}

function handleControllerError(error, res, operation) {
  if (error instanceof mongoose.Error.ValidationError) {
    return res.status(400).json({
      message: error.message
    });
  }

  if (error instanceof mongoose.Error.CastError) {
    return res.status(400).json({
      message: 'Invalid task ID'
    });
  }

  if (error.statusCode === 400) {
    return res.status(400).json({
      message: error.message
    });
  }

  console.error(`${operation} error:`, error);
  return res.status(500).json({
    message: `Failed to ${operation}`
  });
}

// Get all tasks
exports.getAllTasks = async (req, res) => {
  try {
    const page = parsePositiveInteger(req.query.page, 1, 'page');
    const limit = parsePositiveInteger(req.query.limit, 10, 'limit', MAX_PAGE_LIMIT);
    const status = req.query.status;
    if (status !== undefined && !TASK_STATUSES.includes(status)) {
      return res.status(400).json({ message: 'Invalid status value' });
    }
    const skip = (page - 1) * limit;

    if (!Number.isSafeInteger(skip)) {
      return res.status(400).json({
        message: 'Invalid page: pagination offset exceeds the supported range'
      });
    }

    const ownerFilter = { owner: req.user._id };
    const taskFilter = status ? { ...ownerFilter, status } : ownerFilter;
    const [tasks, total, statusCounts] = await Promise.all([
      Task.find(taskFilter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      Task.countDocuments(taskFilter),
      Task.aggregate([
        { $match: ownerFilter },
        { $group: { _id: '$status', count: { $sum: 1 } } }
      ])
    ]);

    const counts = statusCounts.reduce((result, item) => {
      result[item._id] = item.count;
      return result;
    }, { Pending: 0, 'In Progress': 0, Completed: 0 });
    counts.Total = counts.Pending + counts['In Progress'] + counts.Completed;

    res.status(200).json({
      tasks,
      counts,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    return handleControllerError(error, res, 'fetch tasks');
  }
};

// Create a new task
exports.createTask = async (req, res) => {
  try {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';

    if (!title) {
      return res.status(400).json({
        message: 'Task title is required'
      });
    }

    if (title.length > 200) {
      return res.status(400).json({
        message: 'Task title cannot exceed 200 characters'
      });
    }

    const task = await Task.create({
      title,
      owner: req.user._id
    });

    return res.status(201).json(task);

  } catch (error) {
    return handleControllerError(error, res, 'create task');
  }
};

// Update task status
exports.updateTask = async (req, res) => {
  try {
    const { id } = req.params;
    const status = req.body?.status;

    if (!isValidTaskId(id)) {
      return res.status(400).json({
        message: 'Invalid task ID'
      });
    }

    if (!TASK_STATUSES.includes(status)) {
      return res.status(400).json({
        message: 'Invalid status value'
      });
    }

    const task = await Task.findOneAndUpdate(
      { _id: id, owner: req.user._id },
      { status },
      { returnDocument: 'after', runValidators: true }
    );

    if (!task) {
      return res.status(404).json({
        message: 'Task not found'
      });
    }

    return res.status(200).json(task);

  } catch (error) {
    return handleControllerError(error, res, 'update task');
  }
};

// Delete a task
exports.deleteTask = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidTaskId(id)) {
      return res.status(400).json({
        message: 'Invalid task ID'
      });
    }

    const task = await Task.findOneAndDelete({ _id: id, owner: req.user._id });

    if (!task) {
      return res.status(404).json({
        message: 'Task not found'
      });
    }

    return res.status(200).json({
      message: 'Task deleted successfully'
    });

  } catch (error) {
    return handleControllerError(error, res, 'delete task');
  }
};
