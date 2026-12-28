<?php

namespace App\Modules\Notifications\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Notifications\Enums\NotificationChannel;
use App\Modules\Notifications\Enums\NotificationMode;
use App\Modules\Notifications\Support\NotificationPreferences;
use App\Modules\Notifications\Support\PushEndpoint;
use Closure;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Notifications\DatabaseNotification;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * In-app notifications, preferences and web push subscriptions.
 */
final class NotificationController extends Controller
{
    public function index(Request $request): Response
    {
        $notifications = $request->user()->notifications()->latest()->limit(100)->get();

        return Inertia::render('notifications/index', [
            'notifications' => $notifications->map(fn (DatabaseNotification $n) => $this->present($n))->values(),
        ]);
    }

    /** The newest few, for the panel under the bell (all of them: index). */
    public function recent(Request $request): JsonResponse
    {
        $user = $request->user();

        return response()->json([
            'items' => $user->notifications()->latest()->limit(6)->get()
                ->map(fn (DatabaseNotification $n) => $this->present($n))->values(),
            'unread' => $user->unreadNotifications()->count(),
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function present(DatabaseNotification $n): array
    {
        return [
            'id' => $n->id,
            'kind' => $n->data['kind'] ?? null,
            'title' => $n->data['title'] ?? '',
            'course' => $n->data['course'] ?? '',
            'institution' => $n->data['institution'] ?? '',
            'url' => $n->data['url'] ?? null,
            'dueAt' => $n->data['due_at'] ?? null,
            'at' => $n->created_at?->toIso8601String(),
            'read' => $n->read_at !== null,
        ];
    }

    /** Opens the linked work and marks the notification read (NTF-1). */
    public function open(Request $request, string $id): RedirectResponse
    {
        $notification = $request->user()->notifications()->findOrFail($id);
        $notification->markAsRead();

        return redirect()->to((string) ($notification->data['url'] ?? route('my-work')));
    }

    public function readAll(Request $request): RedirectResponse
    {
        $request->user()->unreadNotifications()->update(['read_at' => now()]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('All notifications marked as read.')]);

        return back();
    }

    public function preferences(Request $request, NotificationPreferences $prefs): Response
    {
        $user = $request->user();

        return Inertia::render('settings/notifications', [
            'preferences' => collect(NotificationChannel::cases())->mapWithKeys(fn (NotificationChannel $c) => [$c->value => $prefs->mode($user, null, $c)->value]),
            'pushKey' => config('services.webpush.public_key'),
            'pushSubscribed' => DB::table('push_subscriptions')->where('user_id', $user->id)->exists(),
        ]);
    }

    public function updatePreferences(Request $request, NotificationPreferences $prefs): RedirectResponse
    {
        $data = $request->validate([
            'in_app' => ['required', Rule::enum(NotificationMode::class)],
            'email' => ['required', Rule::enum(NotificationMode::class)],
            'push' => ['required', Rule::enum(NotificationMode::class)],
        ]);

        foreach (NotificationChannel::cases() as $channel) {
            $prefs->set($request->user(), null, null, $channel, NotificationMode::from($data[$channel->value]));
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Notification settings saved.')]);

        return back();
    }

    public function subscribe(Request $request): JsonResponse
    {
        $data = $request->validate([
            'endpoint' => ['required', 'url:https', 'max:2000', function (string $attribute, mixed $value, Closure $fail) {
                if (! PushEndpoint::isAllowed((string) $value)) {
                    $fail(__('This browser\'s push service is not supported.'));
                }
            }],
            'keys.p256dh' => ['required', 'string'],
            'keys.auth' => ['required', 'string'],
        ]);

        DB::table('push_subscriptions')->whereRaw('md5(endpoint) = md5(?)', [$data['endpoint']])->delete();
        DB::table('push_subscriptions')->insert([
            'user_id' => $request->user()->id,
            'endpoint' => $data['endpoint'],
            'keys' => json_encode($data['keys']),
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return response()->json(['ok' => true], 201);
    }

    public function unsubscribe(Request $request): JsonResponse
    {
        DB::table('push_subscriptions')->where('user_id', $request->user()->id)->delete();

        return response()->json(['ok' => true]);
    }
}
