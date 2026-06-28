<?php
require_once __DIR__ . '/../_bootstrap.php';

session_destroy();
json_response(['success' => true]);
