<?php

use App\Http\Controllers\Api\RoomController;
use Illuminate\Support\Facades\Route;

Route::get('/providers', [RoomController::class, 'providers']);

Route::post('/rooms', [RoomController::class, 'store']);
Route::get('/rooms/{room}', [RoomController::class, 'show']);
Route::post('/rooms/{room}/join', [RoomController::class, 'join']);
Route::post('/rooms/{room}/leave', [RoomController::class, 'leave']);
Route::get('/rooms/{room}/movies', [RoomController::class, 'movies']);
Route::post('/rooms/{room}/swipes', [RoomController::class, 'swipe']);
Route::delete('/rooms/{room}/swipes/{movie}', [RoomController::class, 'undoSwipe'])->whereNumber('movie');
