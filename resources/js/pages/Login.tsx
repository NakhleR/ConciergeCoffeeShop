import { Form, Head } from '@inertiajs/react';
import '../../css/admin.css';

export default function Login() {
    return (
        <main className="cms cms-login">
            <Head title="Editor sign in — Concierge" />
            <section>
                <img className="cms-host" src="/assets/images/mascot_mobile.svg" alt="" width="108" height="144" />
                <a href="/">
                    <img src="/assets/icons/concierge.svg" alt="Concierge" width="232" height="45" />
                </a>
                <h1>Sign in to the editor</h1>
                <Form action="/admin/login" method="post" resetOnError={['password']}>
                    {({ processing, errors }) => (
                        <>
                            <label>
                                Email address
                                <input type="email" name="email" required autoComplete="username" />
                            </label>
                            <label>
                                Password
                                <input type="password" name="password" required autoComplete="current-password" />
                            </label>
                            {Object.keys(errors).length > 0 && <p role="alert">{Object.values(errors)[0]}</p>}
                            <button type="submit" className="cms-solid" disabled={processing}>
                                {processing ? 'Signing in…' : 'Sign in'}
                            </button>
                        </>
                    )}
                </Form>
                <a href="/">← Back to the café</a>
            </section>
        </main>
    );
}
