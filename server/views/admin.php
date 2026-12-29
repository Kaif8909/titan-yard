<?php
use TitanYard\Services\StaffAccess;

$e = static fn($value) => htmlspecialchars((string) $value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
$csrf = '<input type="hidden" name="csrf" value="' . $e($_SESSION['csrf'] ?? '') . '">';
$titles = ['login'=>'Staff sign in', 'home'=>'Staff workspace', 'password'=>'Change password', 'staff'=>'Staff accounts', 'message'=>'Staff access'];
$roleOptions = static function (string $selected = 'reception') use ($e): void {
    foreach (StaffAccess::ROLES as $role) {
        echo '<option value="' . $e($role) . '"' . ($selected === $role ? ' selected' : '') . '>' . $e(ucfirst($role)) . '</option>';
    }
};
?>
<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title><?= $e($titles[$screen]) ?> | Titan Yard</title>
<link rel="stylesheet" href="/css/styles.css"><link rel="icon" href="/assets/logos/favicon.svg">
</head><body class="staff-page">
<a class="skip-link" href="#main">Skip to content</a>
<header class="staff-header"><div class="wrap">
<a href="/admin"><img width="150" height="40" src="/assets/logos/titan-yard-dark.svg" alt="Titan Yard staff workspace"></a>
<?php if ($staff): ?><nav aria-label="Staff navigation">
<a href="/admin">Workspace</a><?php if ($staff['role'] === 'owner'): ?><a href="/admin/staff">Staff</a><?php endif ?>
<a href="/admin/password">Password</a><form method="post" action="/admin/logout"><?= $csrf ?><button>Sign out</button></form>
</nav><?php endif ?></div></header>
<main id="main" class="wrap staff-main">
<?php if ($staff): ?><p class="eyebrow"><?= $e($staff['display_name']) ?> · <?= $e($staff['role']) ?></p><?php endif ?>
<h1 class="section-title"><?= $e($titles[$screen]) ?></h1>
<?php if ($message !== ''): ?><p role="status" class="staff-notice"><?= $e($message) ?></p><?php endif ?>
<?php if ($screen === 'login'): ?>
<form class="staff-form" method="post" action="/admin/login"><?= $csrf ?>
<label>Email address<input type="email" name="email" required maxlength="254" autocomplete="username"></label>
<label>Password<input type="password" required name="password" autocomplete="current-password"></label>
<button class="btn btn-primary">Sign in</button></form>
<?php elseif ($screen === 'password'): ?>
<form class="staff-form" method="post" action="/admin/password"><?= $csrf ?>
<label>Current password<input type="password" name="current" required autocomplete="current-password"></label>
<label>New password<input type="password" name="password" required autocomplete="new-password" aria-describedby="password-help"></label>
<p id="password-help">Use 15–72 bytes. Changing your password signs you out on every device.</p>
<button class="btn btn-primary">Change password</button></form>
<?php elseif ($screen === 'home'): ?>
<h2>Available now</h2><div class="staff-actions">
<?php if ($staff['role'] === 'owner'): ?><a class="btn btn-primary" href="/admin/staff">Manage staff</a><?php endif ?>
<a class="btn btn-dark" href="/admin/password">Change password</a></div>
<h2>Upcoming tools</h2><p>These tools will open in later parts.</p><ul class="staff-tools">
<?php foreach (StaffAccess::capabilities($staff['role']) as $tool): if ($tool === 'staff') continue; ?>
<li><?= $e($tool === 'enquiries' ? 'Enquiry inbox' : ucfirst($tool)) ?></li><?php endforeach ?>
</ul>
<?php elseif ($screen === 'staff'): ?>
<h2>Create account</h2>
<form class="staff-form" method="post" action="/admin/staff/create"><?= $csrf ?>
<label>Name<input name="name" maxlength="100" required></label>
<label>Email address<input name="email" type="email" maxlength="254" required autocomplete="off"></label>
<label>Role<select name="role"><?php $roleOptions(); ?></select></label>
<label>Initial password (15–72 bytes)<input type="password" name="password" required autocomplete="new-password"></label>
<button class="btn btn-primary">Create account</button></form>
<h2>Staff directory</h2>
<ul class="staff-directory"><?php foreach ($rows as $row): ?>
<li><h3><?= $e($row['display_name']) ?></h3><p><?= $e($row['email']) ?> · <?= $e(ucfirst($row['role'])) ?> · <?= $row['is_active'] ? 'Active' : 'Inactive' ?></p>
<?php if ($row['is_active']): ?><div class="staff-actions">
<form method="post" action="/admin/staff/role"><?= $csrf ?><input type="hidden" name="id" value="<?= $e($row['id']) ?>">
<label>Role for <?= $e($row['display_name']) ?><select name="role"><?php $roleOptions($row['role']); ?></select></label>
<button class="btn btn-dark">Save role</button></form>
<form method="post" action="/admin/staff/deactivate"><?= $csrf ?><input type="hidden" name="id" value="<?= $e($row['id']) ?>">
<button class="text-link" aria-label="Deactivate <?= $e($row['display_name']) ?>">Deactivate</button></form>
</div><?php endif ?></li><?php endforeach ?></ul>
<?php else: ?><a class="text-link" href="<?= $staff ? '/admin' : '/admin/login' ?>">Return to <?= $staff ? 'workspace' : 'sign in' ?></a><?php endif ?>
</main></body></html>
