<?php
declare(strict_types=1);
use TitanYard\Database;
use TitanYard\Services\StaffAccess;

if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
try {
    require dirname(__DIR__) . '/server/bootstrap.php';
    $input = json_decode(stream_get_contents(STDIN), true, flags: JSON_THROW_ON_ERROR);
    (new StaffAccess(Database::staffConnection()))->firstOwner($input['name'], $input['email'], $input['password']);
    echo "Owner created. Open /admin/login to sign in.\n";
} catch (DomainException $error) {
    fwrite(STDERR, $error->getMessage() . "\n");
    exit(1);
} catch (Throwable) {
    fwrite(STDERR, "Could not create the owner. Check the staff database credentials and migrations.\n");
    exit(1);
}
