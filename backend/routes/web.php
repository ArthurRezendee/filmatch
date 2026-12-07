<?php

use Illuminate\Support\Facades\Route;

/*
 * O app web (build do Expo) é copiado para public/ na imagem de produção.
 * Qualquer rota que não seja da API devolve o index.html e o expo-router resolve no navegador.
 */
$page = function (string $file) {
    $path = public_path($file);

    return is_file($path)
        ? response(file_get_contents($path), 200, [
            'Content-Type' => 'text/html; charset=utf-8',
            'Cache-Control' => 'no-cache', // sempre pega a versão nova do app
        ])
        : response('O app web ainda não foi gerado. Em desenvolvimento, use o Expo (make app).', 404);
};

// A landing com as instruções de instalação é a própria entrada do app
Route::redirect('/instalar', '/');

Route::fallback(fn () => $page('index.html'))
    ->where('fallbackPlaceholder', '^(?!api(/|$)|downloads/).*$');
