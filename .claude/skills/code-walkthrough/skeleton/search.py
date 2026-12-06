def bisect_left(a, x):
    """Return the first index i with a[i] >= x; a must be sorted."""
    lo, hi = 0, len(a)
    while lo < hi:
        mid = (lo + hi) // 2
        if a[mid] < x:
            lo = mid + 1
        else:
            hi = mid
    return lo


def insort(a, x):
    """Insert x into the sorted list a and keep it sorted."""
    i = bisect_left(a, x)
    a.insert(i, x)
    return i
