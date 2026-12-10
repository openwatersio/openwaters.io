import { createFileRoute } from '@tanstack/react-router'
import { Directory, directoryHead, loadDirectory } from './-directory'

export const Route = createFileRoute('/currents/$lang/$')({
  loader: ({ params }) => loadDirectory('current', params.lang, params._splat),
  head: ({ loaderData }) => directoryHead('current', loaderData),
  component: () => <Directory kind="current" page={Route.useLoaderData()} />,
})
