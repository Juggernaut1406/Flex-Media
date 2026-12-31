This is the player behind Flex Media's Music page.

It is Dawn FM 2.13.0 (https://github.com/wenujacodes/DawnFM, commit bf30de0),
by wenujacodes and contributors, changed so it runs out of sight and Flex
Media's Music page can draw what it plays. Like Dawn FM it is free software under the GPL-3.0 (see LICENSE).
Every change is in changes-from-dawn-fm.patch. To build it: apply the patch to
that commit and run "cargo build --release --locked".

Flex Media starts it by itself (with --flex). Without this folder, Flex Media
goes back to using the normal Dawn FM program.
