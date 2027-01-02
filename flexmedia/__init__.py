"""Flex Media, one file for each part of the program."""
import sys

# in this order: a part may use the ones before it while it loads
from . import core  # noqa: E402,F401
from . import library  # noqa: E402,F401
from . import games  # noqa: E402,F401
from . import music  # noqa: E402,F401
from . import musiccovers  # noqa: E402,F401
from . import controllers  # noqa: E402,F401
from . import emulators  # noqa: E402,F401
from . import emusettings  # noqa: E402,F401
from . import gamepictures  # noqa: E402,F401
from . import comics  # noqa: E402,F401
from . import video  # noqa: E402,F401
from . import posters  # noqa: E402,F401
from . import artfinder  # noqa: E402,F401
from . import icons  # noqa: E402,F401
from . import tv  # noqa: E402,F401
from . import page  # noqa: E402,F401
from . import server  # noqa: E402,F401
from . import updates  # noqa: E402,F401
from . import podcasts  # noqa: E402,F401
from . import archive  # noqa: E402,F401
from . import phone  # noqa: E402,F401
from . import popout  # noqa: E402,F401
from . import desktop  # noqa: E402,F401

_loaded = {name.rpartition(".")[2]: part for name, part in sys.modules.items()
           if name.startswith(__name__ + ".")}
# Some parts use each other. What a part needs from one that loads after it
# is handed over here, once all of them are there.
for _part in _loaded.values():
    for _name, _wanted in getattr(_part, "LATER", {}).items():
        for _thing in _wanted.split():
            setattr(_part, _thing, _loaded[_name] if _thing == _name
                    else getattr(_loaded[_name], _thing))
