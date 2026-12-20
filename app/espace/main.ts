import { mount } from 'svelte';
import '../src/app.css';
import EspaceClient from '../src/lib/composants/EspaceClient.svelte';

mount(EspaceClient, { target: document.getElementById('espace')! });
