<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\File;
use Tests\TestCase;

class WebAppTest extends TestCase
{
    private string $index;

    protected function setUp(): void
    {
        parent::setUp();
        $this->index = public_path('index.html');
        File::put($this->index, '<!doctype html><div id="root"></div>');
    }

    protected function tearDown(): void
    {
        File::delete($this->index);
        parent::tearDown();
    }

    public function test_app_routes_serve_the_web_app(): void
    {
        $this->get('/')->assertOk()->assertSee('id="root"', false);
        $this->get('/room/K7P2QX')->assertOk()->assertSee('id="root"', false);
    }

    public function test_old_install_page_redirects_to_landing(): void
    {
        $this->get('/instalar')->assertRedirect('/');
    }

    public function test_unknown_api_routes_stay_json_404(): void
    {
        $this->get('/downloads/filmatch.apk')->assertNotFound();
        $this->getJson('/api/nao-existe')->assertNotFound()->assertHeader('content-type', 'application/json');
    }
}
