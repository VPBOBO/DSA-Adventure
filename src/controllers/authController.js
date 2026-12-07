const AuthService = require('../services/AuthService');

exports.login = async (req, res, next) => {
  try {
    const { username, password } = req.body;
    const { user, token } = await AuthService.authenticate(username, password);
    res.json({
      message: 'Login successful',
      token,
      user: user.toSafeJSON(),
    });
  } catch (err) {
    next(err);
  }
};

exports.register = async (req, res, next) => {
  const requestedRole = req.body?.role === 'INSTRUCTOR' ? 'INSTRUCTOR' : 'STUDENT';
  try {
    const { name, username, password, role, joinCode } = req.body;
    const { user, token, joinedClass } = await AuthService.registerAccount({
      name,
      username,
      password,
      role: requestedRole,
      joinCode,
    });

    const roleLabel = user.role === 'ADMIN' ? 'System Admin' : user.role === 'INSTRUCTOR' ? 'Instructor' : 'Student';
    res.status(201).json({
      message: `${roleLabel} account created!`,
      token,
      user: user.toSafeJSON(),
      joinedClass,
    });
  } catch (err) {
    next(err);
  }
};

exports.me = async (req, res) => {
  res.json({ user: req.user.toSafeJSON() });
};
