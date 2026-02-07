const User = require('../models/User');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');

const generateToken = (userId) => {
  return jwt.sign({ userId }, process.env.JWT_SECRET || 'your-secret-key-change-in-production', {
    expiresIn: '7d'
  });
};

exports.signup = async (req, res) => {
  try {
    const { fullName, phoneNumber, email, password, companyName, isAgency } = req.body;
    const platform = req.platform || 'web';
    const deviceId = req.deviceId || null;

    if (!fullName || !phoneNumber || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide all required fields'
      });
    }

    const connectionState = mongoose.connection.readyState;
    if (connectionState !== 1) {
      return res.status(503).json({
        success: false,
        message: 'Database connection failed. Please check MongoDB connection and try again later.'
      });
    }

    let existingUser;
    try {
      existingUser = await User.findOne({ email });
    } catch (err) {
      return res.status(500).json({
        success: false,
        message: 'Database error. Please try again later.'
      });
    }

    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'User already exists with this email'
      });
    }

    let user;
    try {
      user = new User({
        fullName,
        phoneNumber,
        email,
        password,
        companyName: companyName || '',
        isAgency: isAgency || 'No'
      });
      await user.save();
    } catch (err) {
      if (err.code === 11000) {
        return res.status(400).json({
          success: false,
          message: 'User already exists with this email'
        });
      }
      
      return res.status(500).json({
        success: false,
        message: 'Failed to save user to database. Please try again later.'
      });
    }

    if (platform && platform !== 'web') {
      try {
        if (user.platforms) {
          const existingPlatform = user.platforms.find(p => p.platform === platform && p.deviceId === deviceId);
          if (existingPlatform) {
            existingPlatform.lastLogin = new Date();
            if (req.appVersion) existingPlatform.appVersion = req.appVersion;
          } else {
            user.platforms.push({
              platform,
              deviceId,
              lastLogin: new Date(),
              appVersion: req.appVersion || null
            });
          }
          await user.save();
        }
      } catch (err) {
        // Platform tracking error - non-critical, continue
      }
    }

    const token = generateToken(user._id || user.id);

    const userData = {
      id: user._id || user.id,
      fullName: user.fullName,
      email: user.email,
      phoneNumber: user.phoneNumber,
      companyName: user.companyName,
      isAgency: user.isAgency
    };

    res.status(201).json({
      success: true,
      message: 'User created successfully',
      token,
      user: userData,
      platform: platform,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error during signup'
    });
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    const platform = req.platform || 'web';
    const deviceId = req.deviceId || null;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide email and password'
      });
    }

    const connectionState = mongoose.connection.readyState;
    if (connectionState !== 1) {
      return res.status(503).json({
        success: false,
        message: 'Database connection failed. Please check MongoDB connection and try again later.'
      });
    }
    
    let user;
    try {
      user = await User.findOne({ email });
    } catch (err) {
      return res.status(500).json({
        success: false,
        message: 'Database error. Please try again later.'
      });
    }

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    if (platform && platform !== 'web') {
      try {
        if (user.platforms) {
          const existingPlatform = user.platforms.find(p => p.platform === platform && p.deviceId === deviceId);
          if (existingPlatform) {
            existingPlatform.lastLogin = new Date();
            if (req.appVersion) existingPlatform.appVersion = req.appVersion;
          } else {
            user.platforms.push({
              platform,
              deviceId,
              lastLogin: new Date(),
              appVersion: req.appVersion || null
            });
          }
          await user.save();
        }
      } catch (err) {
        // Platform tracking error - non-critical, continue
      }
    }

    const token = generateToken(user._id || user.id);

    const userData = {
      id: user._id || user.id,
      fullName: user.fullName,
      email: user.email,
      phoneNumber: user.phoneNumber,
      companyName: user.companyName,
      isAgency: user.isAgency
    };

    res.json({
      success: true,
      message: 'Login successful',
      token,
      user: userData,
      platform: platform,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error during login'
    });
  }
};
